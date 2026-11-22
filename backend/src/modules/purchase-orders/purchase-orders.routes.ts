import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requirePermission } from "../../auth/session.js";
import { writeAudit } from "../../lib/audit.js";
import { isDateOnlyString, parseDateOnly } from "../../lib/dates.js";
import { errors } from "../../lib/errors.js";
import { created, ok, okPage, parse } from "../../lib/http.js";
import { money, sumMoney } from "../../lib/money.js";
import { paginationSchema, pageMeta, idParamSchema } from "../../lib/pagination.js";
import { prisma } from "../../lib/prisma.js";
import { presentPurchaseOrder } from "../../presenters/index.js";
import { createBatchWithMovement } from "../../services/batch.service.js";
import { getOperationalContext, nextDocumentNumber } from "../../services/settings.service.js";
import {
  findIdempotentResponse,
  hashRequest,
  idempotencyKeyFrom,
  reserveIdempotencyKey,
  storeIdempotentResponse,
} from "../../services/idempotency.service.js";
import { clientIp } from "../../plugins/auth-types.js";

const dateOnly = z
  .string()
  .refine((value) => isDateOnlyString(value), "Expected a date in YYYY-MM-DD format")
  .transform((value) => parseDateOnly(value));

const createPoSchema = z.object({
  supplierId: z.string().uuid(),
  expectedDeliveryDate: dateOnly.optional(),
  notes: z.string().trim().max(1000).optional(),
  submit: z.boolean().optional(),
  items: z
    .array(
      z.object({
        medicineId: z.string().uuid(),
        orderedQty: z.coerce.number().int().positive().max(1_000_000),
        unitPrice: z.coerce.number().min(0).max(10_000_000),
      }),
    )
    .min(1, "A purchase order needs at least one item"),
});

const updatePoSchema = z.object({
  supplierId: z.string().uuid().optional(),
  expectedDeliveryDate: dateOnly.nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  items: createPoSchema.shape.items.optional(),
});

const receiptSchema = z.object({
  notes: z.string().trim().max(1000).optional(),
  items: z
    .array(
      z.object({
        purchaseOrderItemId: z.string().uuid(),
        quantity: z.coerce.number().int().positive().max(1_000_000),
        batchNumber: z.string().trim().min(1).max(80),
        mfgDate: dateOnly.optional(),
        expiryDate: dateOnly,
        purchasePrice: z.coerce.number().min(0).max(10_000_000).optional(),
        mrp: z.coerce.number().min(0).max(10_000_000).optional(),
        location: z.string().trim().max(80).optional(),
      }),
    )
    .min(1, "A receipt needs at least one line"),
});

function poInclude() {
  return {
    supplier: true,
    createdBy: { select: { name: true } },
    items: {
      include: { medicine: { include: { category: true } } },
      orderBy: { createdAt: "asc" as const },
    },
    receipts: {
      select: { id: true, receiptNumber: true, receivedAt: true },
      orderBy: { receivedAt: "desc" as const },
    },
  };
}

export async function purchaseOrderRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/purchase-orders",
    { schema: { tags: ["purchase-orders"], summary: "List purchase orders" } },
    async (request, reply) => {
      requirePermission(request, "purchase_orders.view");
      const query = parse(
        paginationSchema.extend({
          supplierId: z.string().uuid().optional(),
          status: z
            .enum([
              "all",
              "DRAFT",
              "ORDERED",
              "PARTIALLY_RECEIVED",
              "RECEIVED",
              "COMPLETED",
              "CANCELLED",
            ])
            .default("all"),
          outstanding: z.enum(["true", "false"]).default("false"),
        }),
        request.query,
      );
      const search = query.search?.trim();
      const where = {
        ...(query.supplierId ? { supplierId: query.supplierId } : {}),
        ...(query.status !== "all" ? { status: query.status as never } : {}),
        ...(search
          ? {
              OR: [
                { poNumber: { contains: search, mode: "insensitive" as const } },
                { supplier: { name: { contains: search, mode: "insensitive" as const } } },
              ],
            }
          : {}),
        ...(query.outstanding === "true"
          ? { status: { in: ["ORDERED", "PARTIALLY_RECEIVED"] as never } }
          : {}),
      };
      const [total, orders] = await Promise.all([
        prisma.purchaseOrder.count({ where }),
        prisma.purchaseOrder.findMany({
          where,
          include: poInclude(),
          orderBy: { createdAt: "desc" },
          skip: (query.page - 1) * query.pageSize,
          take: query.pageSize,
        }),
      ]);
      return okPage(reply, orders.map(presentPurchaseOrder), pageMeta(query, total));
    },
  );

  app.post(
    "/purchase-orders",
    { schema: { tags: ["purchase-orders"], summary: "Create a purchase order" } },
    async (request, reply) => {
      const auth = requirePermission(request, "purchase_orders.manage");
      const body = parse(createPoSchema, request.body);
      const context = await getOperationalContext();

      const supplier = await prisma.supplier.findUnique({ where: { id: body.supplierId } });
      if (!supplier || !supplier.isActive) {
        throw errors.validation("The selected supplier is not active");
      }
      const uniqueMedicines = new Set(body.items.map((item) => item.medicineId));
      if (uniqueMedicines.size !== body.items.length) {
        throw errors.validation("Each medicine can only appear once on a purchase order");
      }
      const medicines = await prisma.medicine.findMany({
        where: { id: { in: [...uniqueMedicines] } },
      });
      if (medicines.length !== uniqueMedicines.size) {
        throw errors.validation("One or more selected medicines do not exist");
      }
      const inactive = medicines.filter((medicine) => !medicine.isActive);
      if (inactive.length > 0) {
        throw errors.validation(`Archived medicine cannot be ordered: ${inactive[0]!.name}`);
      }

      const order = await prisma.$transaction(async (tx) => {
        const poNumber = await nextDocumentNumber(tx, "PO", context.timeZone);
        const items = body.items.map((item) => ({
          medicineId: item.medicineId,
          orderedQty: item.orderedQty,
          unitPrice: money(item.unitPrice),
          lineTotal: money(money(item.unitPrice).mul(item.orderedQty)),
        }));
        const total = sumMoney(items.map((item) => item.lineTotal));
        return tx.purchaseOrder.create({
          data: {
            poNumber,
            supplierId: body.supplierId,
            expectedDeliveryDate: body.expectedDeliveryDate ?? null,
            notes: body.notes ?? null,
            status: body.submit ? "ORDERED" : "DRAFT",
            submittedAt: body.submit ? new Date() : null,
            totalAmount: total,
            createdById: auth.user.id,
            items: { create: items },
          },
          include: poInclude(),
        });
      });

      await writeAudit({
        userId: auth.user.id,
        action: order.status === "ORDERED" ? "PURCHASE_ORDER_SUBMITTED" : "PURCHASE_ORDER_CREATED",
        module: "procurement",
        entityType: "purchase_order",
        entityId: order.id,
        after: { poNumber: order.poNumber, total: order.totalAmount.toString() },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });

      return created(reply, presentPurchaseOrder(order));
    },
  );

  app.get(
    "/purchase-orders/:id",
    { schema: { tags: ["purchase-orders"], summary: "Get a purchase order" } },
    async (request, reply) => {
      requirePermission(request, "purchase_orders.view");
      const { id } = parse(idParamSchema, request.params);
      const order = await prisma.purchaseOrder.findUnique({
        where: { id },
        include: poInclude(),
      });
      if (!order) throw errors.notFound("Purchase order");
      return ok(reply, presentPurchaseOrder(order));
    },
  );

  app.patch(
    "/purchase-orders/:id",
    { schema: { tags: ["purchase-orders"], summary: "Update a draft purchase order" } },
    async (request, reply) => {
      const auth = requirePermission(request, "purchase_orders.manage");
      const { id } = parse(idParamSchema, request.params);
      const body = parse(updatePoSchema, request.body);
      const existing = await prisma.purchaseOrder.findUnique({
        where: { id },
        include: { items: true },
      });
      if (!existing) throw errors.notFound("Purchase order");
      if (existing.status !== "DRAFT") {
        throw errors.invalidState("Only draft purchase orders can be edited");
      }
      if (body.supplierId) {
        const supplier = await prisma.supplier.findUnique({ where: { id: body.supplierId } });
        if (!supplier || !supplier.isActive) {
          throw errors.validation("The selected supplier is not active");
        }
      }

      const order = await prisma.$transaction(async (tx) => {
        if (body.items) {
          const unique = new Set(body.items.map((item) => item.medicineId));
          if (unique.size !== body.items.length) {
            throw errors.validation("Each medicine can only appear once on a purchase order");
          }
          const count = await tx.medicine.count({ where: { id: { in: [...unique] } } });
          if (count !== unique.size) {
            throw errors.validation("One or more selected medicines do not exist");
          }
          await tx.purchaseOrderItem.deleteMany({ where: { purchaseOrderId: id } });
          await tx.purchaseOrderItem.createMany({
            data: body.items.map((item) => ({
              purchaseOrderId: id,
              medicineId: item.medicineId,
              orderedQty: item.orderedQty,
              unitPrice: money(item.unitPrice),
              lineTotal: money(money(item.unitPrice).mul(item.orderedQty)),
            })),
          });
        }
        const items = await tx.purchaseOrderItem.findMany({ where: { purchaseOrderId: id } });
        return tx.purchaseOrder.update({
          where: { id },
          data: {
            ...(body.supplierId ? { supplierId: body.supplierId } : {}),
            ...(body.expectedDeliveryDate !== undefined
              ? { expectedDeliveryDate: body.expectedDeliveryDate }
              : {}),
            ...(body.notes !== undefined ? { notes: body.notes } : {}),
            ...(body.items ? { totalAmount: sumMoney(items.map((item) => item.lineTotal)) } : {}),
          },
          include: poInclude(),
        });
      });

      await writeAudit({
        userId: auth.user.id,
        action: "PURCHASE_ORDER_UPDATED",
        module: "procurement",
        entityType: "purchase_order",
        entityId: id,
        before: existing,
        after: order,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return ok(reply, presentPurchaseOrder(order));
    },
  );

  app.post(
    "/purchase-orders/:id/submit",
    { schema: { tags: ["purchase-orders"], summary: "Submit a draft purchase order" } },
    async (request, reply) => {
      const auth = requirePermission(request, "purchase_orders.manage");
      const { id } = parse(idParamSchema, request.params);
      const existing = await prisma.purchaseOrder.findUnique({
        where: { id },
        include: { items: true },
      });
      if (!existing) throw errors.notFound("Purchase order");
      if (existing.status !== "DRAFT") {
        throw errors.invalidState("Only a draft purchase order can be submitted");
      }
      if (existing.items.length === 0) {
        throw errors.invalidState("Cannot submit an empty purchase order");
      }
      const order = await prisma.purchaseOrder.update({
        where: { id },
        data: { status: "ORDERED", submittedAt: new Date() },
        include: poInclude(),
      });
      await writeAudit({
        userId: auth.user.id,
        action: "PURCHASE_ORDER_SUBMITTED",
        module: "procurement",
        entityType: "purchase_order",
        entityId: id,
        after: { status: "ORDERED" },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return ok(reply, presentPurchaseOrder(order));
    },
  );

  app.post(
    "/purchase-orders/:id/cancel",
    { schema: { tags: ["purchase-orders"], summary: "Cancel an un-received purchase order" } },
    async (request, reply) => {
      const auth = requirePermission(request, "purchase_orders.manage");
      const { id } = parse(idParamSchema, request.params);
      const existing = await prisma.purchaseOrder.findUnique({
        where: { id },
        include: { receipts: true },
      });
      if (!existing) throw errors.notFound("Purchase order");
      if (existing.receipts.length > 0) {
        throw errors.invalidState("A purchase order with receipts cannot be cancelled");
      }
      if (!["DRAFT", "ORDERED"].includes(existing.status)) {
        throw errors.invalidState("This purchase order can no longer be cancelled");
      }
      const order = await prisma.purchaseOrder.update({
        where: { id },
        data: { status: "CANCELLED" },
        include: poInclude(),
      });
      await writeAudit({
        userId: auth.user.id,
        action: "PURCHASE_ORDER_CANCELLED",
        module: "procurement",
        entityType: "purchase_order",
        entityId: id,
        after: { status: "CANCELLED" },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return ok(reply, presentPurchaseOrder(order));
    },
  );

  app.post(
    "/purchase-orders/:id/complete",
    {
      schema: {
        tags: ["purchase-orders"],
        summary: "Close a fully received purchase order",
      },
    },
    async (request, reply) => {
      const auth = requirePermission(request, "purchase_orders.manage");
      const { id } = parse(idParamSchema, request.params);
      const existing = await prisma.purchaseOrder.findUnique({
        where: { id },
        include: { items: true },
      });
      if (!existing) throw errors.notFound("Purchase order");
      if (existing.status !== "RECEIVED") {
        throw errors.invalidState("Only a fully received purchase order can be completed");
      }
      const outstanding = existing.items.filter((item) => item.receivedQty < item.orderedQty);
      if (outstanding.length > 0) {
        throw errors.invalidState("Outstanding quantities remain on this purchase order");
      }
      const order = await prisma.purchaseOrder.update({
        where: { id },
        data: { status: "COMPLETED", completedAt: new Date() },
        include: poInclude(),
      });
      await writeAudit({
        userId: auth.user.id,
        action: "PURCHASE_ORDER_COMPLETED",
        module: "procurement",
        entityType: "purchase_order",
        entityId: id,
        after: { status: "COMPLETED" },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return ok(reply, presentPurchaseOrder(order));
    },
  );

  app.post(
    "/purchase-orders/:id/receipts",
    { schema: { tags: ["purchase-orders"], summary: "Receive goods against a purchase order" } },
    async (request, reply) => {
      const auth = requirePermission(request, "purchase_orders.manage");
      const { id } = parse(idParamSchema, request.params);
      const body = parse(receiptSchema, request.body);
      const context = await getOperationalContext();
      const idempotencyKey = idempotencyKeyFrom(request.headers["idempotency-key"]);
      const requestHash = hashRequest({ id, body });

      if (idempotencyKey) {
        const stored = await findIdempotentResponse("purchase-order-receipt", idempotencyKey, requestHash);
        if (stored) return reply.status(stored.statusCode).send(stored.response);
      }

      for (const item of body.items) {
        if (item.expiryDate.getTime() <= context.today.getTime()) {
          throw errors.validation(
            `Batch ${item.batchNumber} has an expiry date that is not in the future`,
          );
        }
        if (item.mfgDate && item.mfgDate.getTime() > item.expiryDate.getTime()) {
          throw errors.validation("Manufacturing date cannot be after the expiry date");
        }
      }

      const result = await prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<Array<{ id: string; status: string }>>`
          SELECT id, status FROM purchase_orders WHERE id = ${id}::text FOR UPDATE
        `;
        const header = locked[0];
        if (!header) throw errors.notFound("Purchase order");
        if (!["ORDERED", "PARTIALLY_RECEIVED"].includes(header.status)) {
          throw errors.invalidState(
            "Goods can only be received against an ordered or partially received purchase order",
          );
        }

        const order = await tx.purchaseOrder.findUnique({
          where: { id },
          include: { items: { include: { medicine: true } }, receipts: true },
        });
        if (!order) throw errors.notFound("Purchase order");

        const receiptCount = order.receipts.length;
        const receipt = await tx.purchaseOrderReceipt.create({
          data: {
            receiptNumber: `GRN-${order.poNumber}-${String(receiptCount + 1).padStart(2, "0")}`,
            purchaseOrderId: id,
            receivedById: auth.user.id,
            notes: body.notes ?? null,
          },
        });

        if (idempotencyKey) {
          await reserveIdempotencyKey(tx, "purchase-order-receipt", idempotencyKey, requestHash);
        }

        for (const line of body.items) {
          const orderItem = order.items.find((item) => item.id === line.purchaseOrderItemId);
          if (!orderItem) {
            throw errors.validation("Receipt line does not belong to this purchase order");
          }
          const outstanding = orderItem.orderedQty - orderItem.receivedQty;
          if (line.quantity > outstanding) {
            throw errors.validation(
              `Cannot receive ${line.quantity} of ${orderItem.medicine.name}; only ${outstanding} outstanding`,
            );
          }
          const batch = await createBatchWithMovement(tx, {
            medicineId: orderItem.medicineId,
            supplierId: order.supplierId,
            batchNumber: line.batchNumber,
            mfgDate: line.mfgDate ?? null,
            expiryDate: line.expiryDate,
            quantity: line.quantity,
            purchasePrice: Number(line.purchasePrice ?? orderItem.unitPrice),
            mrp: Number(line.mrp ?? orderItem.medicine.defaultMrp ?? 0),
            location: line.location ?? null,
            userId: auth.user.id,
            referenceType: "PURCHASE_ORDER_RECEIPT",
            referenceId: receipt.id,
            reason: `Goods received against ${order.poNumber}`,
            movementType: "PURCHASE_RECEIPT",
          });
          await tx.purchaseOrderReceiptItem.create({
            data: {
              receiptId: receipt.id,
              purchaseOrderItemId: orderItem.id,
              batchId: batch.id,
              quantity: line.quantity,
              purchasePrice: Number(line.purchasePrice ?? orderItem.unitPrice),
              expiryDate: line.expiryDate,
            },
          });
          await tx.purchaseOrderItem.update({
            where: { id: orderItem.id },
            data: { receivedQty: { increment: line.quantity } },
          });
        }

        const items = await tx.purchaseOrderItem.findMany({ where: { purchaseOrderId: id } });
        const fullyReceived = items.every((item) => item.receivedQty >= item.orderedQty);
        const updated = await tx.purchaseOrder.update({
          where: { id },
          data: { status: fullyReceived ? "RECEIVED" : "PARTIALLY_RECEIVED" },
          include: poInclude(),
        });

        return { order: presentPurchaseOrder(updated), receiptId: receipt.id };
      });

      await writeAudit({
        userId: auth.user.id,
        action: "PURCHASE_RECEIPT_POSTED",
        module: "procurement",
        entityType: "purchase_order",
        entityId: id,
        after: { receiptId: result.receiptId, status: result.order.rawStatus },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });

      const payload = { success: true, data: result };
      if (idempotencyKey) {
        await prisma.idempotencyKey.update({
          where: { scope_key: { scope: "purchase-order-receipt", key: idempotencyKey } },
          data: { statusCode: 201, response: payload as never },
        });
      }
      return reply.status(201).send(payload);
    },
  );
}
