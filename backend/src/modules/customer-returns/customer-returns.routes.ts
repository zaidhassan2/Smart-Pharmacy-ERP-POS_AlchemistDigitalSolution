import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requirePermission } from "../../auth/session.js";
import { writeAudit } from "../../lib/audit.js";
import { errors } from "../../lib/errors.js";
import { created, ok, okPage, parse } from "../../lib/http.js";
import { money } from "../../lib/money.js";
import { paginationArgs, paginationSchema, pageMeta, idParamSchema } from "../../lib/pagination.js";
import { prisma } from "../../lib/prisma.js";
import { presentCustomerReturn, presentSale } from "../../presenters/index.js";
import { createBatchWithMovement } from "../../services/batch.service.js";
import { recordMovement } from "../../services/inventory.service.js";
import { getOperationalContext, nextDocumentNumber } from "../../services/settings.service.js";
import { clientIp } from "../../plugins/auth-types.js";

const REASON_CODES = [
  "WRONG_MEDICINE",
  "DAMAGED_PACKAGING",
  "CUSTOMER_CHANGED_MIND",
  "QUALITY_ISSUE",
  "OTHER",
] as const;

const REASON_ALIASES: Record<string, (typeof REASON_CODES)[number]> = {
  "wrong medicine": "WRONG_MEDICINE",
  "damaged packaging": "DAMAGED_PACKAGING",
  "customer changed mind": "CUSTOMER_CHANGED_MIND",
  "product quality issue": "QUALITY_ISSUE",
  other: "OTHER",
};

const reasonSchema = z.preprocess((value) => {
  if (typeof value !== "string") return value;
  const normalized = value.trim().toLowerCase();
  return REASON_ALIASES[normalized] ?? value.toUpperCase();
}, z.enum(REASON_CODES));

const createReturnSchema = z.object({
  saleId: z.string().uuid(),
  reason: reasonSchema.default("OTHER"),
  notes: z.string().trim().max(1000).optional(),
  items: z
    .array(
      z.object({
        saleItemId: z.string().uuid(),
        quantity: z.coerce.number().int().positive().max(100_000),
        reason: reasonSchema.optional(),
      }),
    )
    .min(1, "Select at least one item to return"),
});

const inspectSchema = z.object({
  items: z
    .array(
      z.object({
        returnItemId: z.string().uuid(),
        disposition: z.enum(["SALEABLE", "DAMAGED", "DISCARDED"]),
      }),
    )
    .optional(),
  notes: z.string().trim().max(1000).optional(),
});

const refundSchema = z.object({
  method: z.enum(["CASH", "CARD", "BANK_TRANSFER", "OTHER"]).default("CASH"),
  reference: z.string().trim().max(120).optional(),
});

function returnInclude() {
  return {
    sale: true,
    customer: true,
    processedBy: { select: { name: true } },
    items: {
      include: {
        saleItem: { include: { medicine: true } },
        batch: true,
      },
    },
    refund: true,
  } as const;
}

async function syncSaleReturnState(tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0], saleId: string) {
  const sale = await tx.sale.findUnique({
    where: { id: saleId },
    include: { items: true },
  });
  if (!sale) return;
  const fullyReturned = sale.items.every((item) => item.returnedQty >= item.quantity);
  const partiallyReturned = sale.items.some((item) => item.returnedQty > 0);
  await tx.sale.update({
    where: { id: saleId },
    data: {
      status: fullyReturned ? "RETURNED" : partiallyReturned ? "PARTIALLY_RETURNED" : "COMPLETED",
      paymentStatus: fullyReturned ? "REFUNDED" : sale.paymentStatus,
    },
  });
}

export async function customerReturnRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/customer-returns/eligible",
    { schema: { tags: ["customer-returns"], summary: "Remaining returnable quantities for an invoice" } },
    async (request, reply) => {
      requirePermission(request, "customer_returns.view");
      const query = parse(
        z.object({ invoiceNumber: z.string().trim().min(1).max(60) }),
        request.query,
      );
      const sale = await prisma.sale.findUnique({
        where: { invoiceNumber: query.invoiceNumber.toUpperCase() },
        include: {
          customer: true,
          cashier: { select: { name: true } },
          items: {
            include: {
              medicine: true,
              allocations: { include: { batch: true } },
            },
          },
          payments: true,
        },
      });
      if (!sale) throw errors.notFound("Invoice");
      return ok(reply, {
        sale: presentSale(sale),
        items: sale.items.map((item) => ({
          saleItemId: item.id,
          medicineId: item.medicineId,
          medicineName: item.medicine.name,
          purchasedQty: item.quantity,
          returnedQty: item.returnedQty,
          remainingQty: Math.max(0, item.quantity - item.returnedQty),
          unitPrice: Number(item.lineTotal.toString()) / Math.max(1, item.quantity),
          allocations: item.allocations.map((allocation) => ({
            batchId: allocation.batchId,
            batchNumber: allocation.batch.batchNumber,
            quantity: allocation.quantity,
            returnedQty: allocation.returnedQty,
            unitPrice: Number(allocation.unitPrice),
          })),
        })),
      });
    },
  );

  app.get(
    "/customer-returns",
    { schema: { tags: ["customer-returns"], summary: "List customer returns" } },
    async (request, reply) => {
      requirePermission(request, "customer_returns.view");
      const query = parse(
        paginationSchema.extend({
          status: z
            .enum(["all", "PENDING_INSPECTION", "APPROVED", "REJECTED", "REFUNDED"])
            .default("all"),
          customerId: z.string().uuid().optional(),
          saleId: z.string().uuid().optional(),
        }),
        request.query,
      );
      const search = query.search?.trim();
      const where = {
        ...(query.status !== "all" ? { status: query.status as never } : {}),
        ...(query.customerId ? { customerId: query.customerId } : {}),
        ...(query.saleId ? { saleId: query.saleId } : {}),
        ...(search
          ? {
              OR: [
                { returnNumber: { contains: search, mode: "insensitive" as const } },
                { sale: { invoiceNumber: { contains: search, mode: "insensitive" as const } } },
                { customer: { name: { contains: search, mode: "insensitive" as const } } },
              ],
            }
          : {}),
      };
      const [total, records] = await Promise.all([
        prisma.customerReturn.count({ where }),
        prisma.customerReturn.findMany({
          where,
          include: returnInclude(),
          orderBy: { createdAt: "desc" },
          ...paginationArgs(query),
        }),
      ]);
      return okPage(reply, records.map(presentCustomerReturn), pageMeta(query, total));
    },
  );

  app.get(
    "/customer-returns/:id",
    { schema: { tags: ["customer-returns"], summary: "Get a customer return" } },
    async (request, reply) => {
      requirePermission(request, "customer_returns.view");
      const { id } = parse(idParamSchema, request.params);
      const record = await prisma.customerReturn.findUnique({
        where: { id },
        include: returnInclude(),
      });
      if (!record) throw errors.notFound("Customer return");
      return ok(reply, presentCustomerReturn(record));
    },
  );

  app.post(
    "/customer-returns",
    {
      schema: {
        tags: ["customer-returns"],
        summary: "Create a return; goods enter quarantine pending inspection",
      },
    },
    async (request, reply) => {
      const auth = requirePermission(request, "customer_returns.manage");
      const body = parse(createReturnSchema, request.body);
      const context = await getOperationalContext();

      const returnId = await prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<Array<{ id: string; status: string; customer_id: string | null }>>`
          SELECT id, status, customer_id FROM sales WHERE id = ${body.saleId}::text FOR UPDATE
        `;
        const header = locked[0];
        if (!header) throw errors.notFound("Sale");
        if (!["COMPLETED", "PARTIALLY_RETURNED"].includes(header.status)) {
          throw errors.invalidState("This sale is not eligible for a customer return");
        }

        const sale = await tx.sale.findUnique({
          where: { id: body.saleId },
          include: {
            items: { include: { allocations: { include: { batch: true } }, medicine: true } },
          },
        });
        if (!sale) throw errors.notFound("Sale");

        const seen = new Set<string>();
        for (const line of body.items) {
          if (seen.has(line.saleItemId)) {
            throw errors.validation("Each sale line may only appear once in a return");
          }
          seen.add(line.saleItemId);
          const saleItem = sale.items.find((item) => item.id === line.saleItemId);
          if (!saleItem) throw errors.validation("Return line does not belong to this sale");
          const remaining = saleItem.quantity - saleItem.returnedQty;
          if (line.quantity > remaining) {
            throw errors.validation(
              `Only ${remaining} unit(s) of ${saleItem.medicine.name} remain eligible for return`,
            );
          }
        }

        const returnNumber = await nextDocumentNumber(tx, "RETURN", context.timeZone);
        const suffix = returnNumber.split("-").pop() ?? "1";
        const record = await tx.customerReturn.create({
          data: {
            returnNumber,
            saleId: sale.id,
            customerId: sale.customerId,
            reason: body.reason,
            status: "PENDING_INSPECTION",
            totalRefund: 0,
            processedById: auth.user.id,
            notes: body.notes ?? null,
          },
        });

        let totalRefund = money(0);

        for (const [lineIndex, line] of body.items.entries()) {
          const saleItem = sale.items.find((item) => item.id === line.saleItemId)!;
          const unitRefund = money(
            Number(saleItem.lineTotal.toString()) / Math.max(1, saleItem.quantity),
          );
          const lineRefund = money(unitRefund.mul(line.quantity));
          totalRefund = totalRefund.plus(lineRefund);

          const returnItem = await tx.customerReturnItem.create({
            data: {
              returnId: record.id,
              saleItemId: saleItem.id,
              batchId: saleItem.allocations[0]?.batchId ?? null,
              quantity: line.quantity,
              unitRefund,
              totalRefund: lineRefund,
              reason: line.reason ?? body.reason,
              disposition: "QUARANTINED",
            },
          });

          let remaining = line.quantity;
          let allocationIndex = 0;
          for (const allocation of saleItem.allocations) {
            if (remaining <= 0) break;
            const available = allocation.quantity - allocation.returnedQty;
            if (available <= 0) continue;
            const take = Math.min(available, remaining);
            const originalBatch = allocation.batch;
            const quarantineBatch = await createBatchWithMovement(tx, {
              medicineId: saleItem.medicineId,
              supplierId: originalBatch.supplierId,
              batchNumber: `${originalBatch.batchNumber}-Q${suffix}${allocationIndex === 0 ? "" : `-${allocationIndex}`}`,
              expiryDate: originalBatch.expiryDate,
              quantity: take,
              purchasePrice: Number(originalBatch.purchasePrice),
              mrp: Number(originalBatch.mrp),
              location: originalBatch.location,
              status: "QUARANTINED",
              sourceBatchId: originalBatch.id,
              userId: auth.user.id,
              referenceType: "CUSTOMER_RETURN",
              referenceId: record.id,
              reason: `Customer return ${returnNumber} (quarantine)`,
              movementType: "CUSTOMER_RETURN_RECEIVED",
            });

            await tx.customerReturnBatchAllocation.create({
              data: {
                returnItemId: returnItem.id,
                batchId: quarantineBatch.id,
                quantity: take,
              },
            });
            await tx.saleBatchAllocation.update({
              where: { id: allocation.id },
              data: { returnedQty: { increment: take } },
            });
            if (allocationIndex === 0) {
              await tx.customerReturnItem.update({
                where: { id: returnItem.id },
                data: { quarantineBatchId: quarantineBatch.id },
              });
            }
            remaining -= take;
            allocationIndex += 1;
          }

          if (remaining > 0) {
            throw errors.insufficientStock(
              `The original batch allocation for ${saleItem.medicine.name} does not cover the requested return`,
            );
          }

          await tx.saleItem.update({
            where: { id: saleItem.id },
            data: { returnedQty: { increment: line.quantity } },
          });
        }

        await tx.customerReturn.update({
          where: { id: record.id },
          data: { totalRefund },
        });
        await syncSaleReturnState(tx, sale.id);
        return record.id;
      });

      const record = await prisma.customerReturn.findUnique({
        where: { id: returnId },
        include: returnInclude(),
      });
      if (!record) throw errors.notFound("Customer return");

      await writeAudit({
        userId: auth.user.id,
        action: "CUSTOMER_RETURN_CREATED",
        module: "customer_returns",
        entityType: "customer_return",
        entityId: record.id,
        after: { returnNumber: record.returnNumber, totalRefund: record.totalRefund.toString() },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });

      return created(reply, presentCustomerReturn(record));
    },
  );

  app.post(
    "/customer-returns/:id/approve",
    {
      schema: {
        tags: ["customer-returns"],
        summary: "Pharmacist inspection: approve returned stock disposition",
      },
    },
    async (request, reply) => {
      const auth = requirePermission(request, "customer_returns.manage");
      const { id } = parse(idParamSchema, request.params);
      const body = parse(inspectSchema, request.body);
      const context = await getOperationalContext();

      await prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<Array<{ id: string; status: string }>>`
          SELECT id, status FROM customer_returns WHERE id = ${id}::text FOR UPDATE
        `;
        const header = locked[0];
        if (!header) throw errors.notFound("Customer return");
        if (header.status !== "PENDING_INSPECTION") {
          throw errors.invalidState("Only a return pending inspection can be approved");
        }
        const record = await tx.customerReturn.findUnique({
          where: { id },
          include: { items: { include: { batch: true } } },
        });
        if (!record) throw errors.notFound("Customer return");

        const dispositionByItem = new Map(
          (body.items ?? []).map((item) => [item.returnItemId, item.disposition]),
        );

        for (const item of record.items) {
          const disposition =
            dispositionByItem.get(item.id) ??
            (item.batch && item.batch.expiryDate.getTime() > context.today.getTime()
              ? "SALEABLE"
              : "DAMAGED");
          // Inspection applies to the quarantined copy of the returned stock, never
          // to the original (possibly depleted) sale batch.
          const batch = item.quarantineBatchId
            ? await tx.medicineBatch.findUnique({ where: { id: item.quarantineBatchId } })
            : item.batch;
          if (!batch) continue;

          if (disposition === "SALEABLE") {
            if (batch.expiryDate.getTime() <= context.today.getTime()) {
              throw errors.invalidState(
                "An expired returned batch cannot be approved for saleable stock",
              );
            }
            await tx.medicineBatch.update({
              where: { id: batch.id },
              data: { status: "ACTIVE" },
            });
            await recordMovement(tx, {
              medicineId: batch.medicineId,
              batchId: batch.id,
              type: "CUSTOMER_RETURN_APPROVED",
              quantityChange: 0,
              previousQty: batch.currentQty,
              newQty: batch.currentQty,
              referenceType: "CUSTOMER_RETURN",
              referenceId: record.id,
              reason: "Returned stock inspected and released to saleable inventory",
              userId: auth.user.id,
            });
          } else if (disposition === "DAMAGED") {
            await tx.medicineBatch.update({
              where: { id: batch.id },
              data: { status: "DAMAGED" },
            });
            await recordMovement(tx, {
              medicineId: batch.medicineId,
              batchId: batch.id,
              type: "DAMAGE",
              quantityChange: 0,
              previousQty: batch.currentQty,
              newQty: batch.currentQty,
              referenceType: "CUSTOMER_RETURN",
              referenceId: record.id,
              reason: "Returned stock rejected as damaged",
              userId: auth.user.id,
            });
          } else {
            await tx.medicineBatch.update({
              where: { id: batch.id },
              data: { currentQty: 0, status: "DEPLETED" },
            });
            await recordMovement(tx, {
              medicineId: batch.medicineId,
              batchId: batch.id,
              type: "EXPIRY_WRITE_OFF",
              quantityChange: -batch.currentQty,
              previousQty: batch.currentQty,
              newQty: 0,
              referenceType: "CUSTOMER_RETURN",
              referenceId: record.id,
              reason: "Returned stock discarded",
              userId: auth.user.id,
            });
          }

          await tx.customerReturnItem.update({
            where: { id: item.id },
            data: { disposition },
          });
        }

        await tx.customerReturn.update({
          where: { id },
          data: {
            status: "APPROVED",
            inspectedById: auth.user.id,
            inspectedAt: new Date(),
            ...(body.notes !== undefined ? { notes: body.notes } : {}),
          },
        });
      });

      await writeAudit({
        userId: auth.user.id,
        action: "CUSTOMER_RETURN_APPROVED",
        module: "customer_returns",
        entityType: "customer_return",
        entityId: id,
        after: body,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });

      const record = await prisma.customerReturn.findUnique({
        where: { id },
        include: returnInclude(),
      });
      if (!record) throw errors.notFound("Customer return");
      return ok(reply, presentCustomerReturn(record));
    },
  );

  app.post(
    "/customer-returns/:id/reject",
    { schema: { tags: ["customer-returns"], summary: "Reject a customer return" } },
    async (request, reply) => {
      const auth = requirePermission(request, "customer_returns.manage");
      const { id } = parse(idParamSchema, request.params);
      const body = parse(inspectSchema.pick({ notes: true }), request.body);

      await prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<Array<{ id: string; status: string }>>`
          SELECT id, status FROM customer_returns WHERE id = ${id}::text FOR UPDATE
        `;
        const header = locked[0];
        if (!header) throw errors.notFound("Customer return");
        if (header.status !== "PENDING_INSPECTION") {
          throw errors.invalidState("Only a return pending inspection can be rejected");
        }
        const record = await tx.customerReturn.findUnique({
          where: { id },
          include: { items: true },
        });
        if (!record) throw errors.notFound("Customer return");
        for (const item of record.items) {
          if (!item.quarantineBatchId) continue;
          await tx.medicineBatch.update({
            where: { id: item.quarantineBatchId },
            data: { status: "DAMAGED" },
          });
          await tx.customerReturnItem.update({
            where: { id: item.id },
            data: { disposition: "DAMAGED" },
          });
        }
        await tx.customerReturn.update({
          where: { id },
          data: {
            status: "REJECTED",
            inspectedById: auth.user.id,
            inspectedAt: new Date(),
            ...(body.notes !== undefined ? { notes: body.notes } : {}),
          },
        });
      });

      await writeAudit({
        userId: auth.user.id,
        action: "CUSTOMER_RETURN_REJECTED",
        module: "customer_returns",
        entityType: "customer_return",
        entityId: id,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });

      const record = await prisma.customerReturn.findUnique({
        where: { id },
        include: returnInclude(),
      });
      if (!record) throw errors.notFound("Customer return");
      return ok(reply, presentCustomerReturn(record));
    },
  );

  app.post(
    "/customer-returns/:id/refund",
    { schema: { tags: ["customer-returns"], summary: "Process the refund for an approved return" } },
    async (request, reply) => {
      const auth = requirePermission(request, "customer_returns.manage");
      const { id } = parse(idParamSchema, request.params);
      const body = parse(refundSchema, request.body);

      await prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<Array<{ id: string; status: string; total_refund: string }>>`
          SELECT id, status, total_refund FROM customer_returns WHERE id = ${id}::text FOR UPDATE
        `;
        const header = locked[0];
        if (!header) throw errors.notFound("Customer return");
        if (header.status !== "APPROVED") {
          throw errors.invalidState("Only an approved return can be refunded");
        }
        const existing = await tx.refund.findUnique({ where: { returnId: id } });
        if (existing) throw errors.conflict("This return has already been refunded");

        const record = await tx.customerReturn.findUnique({
          where: { id },
          include: { sale: true },
        });
        if (!record) throw errors.notFound("Customer return");
        const amount = money(record.totalRefund);
        await tx.refund.create({
          data: {
            returnId: id,
            amount,
            method: body.method,
            reference: body.reference ?? null,
            processedById: auth.user.id,
          },
        });
        await tx.customerReturn.update({
          where: { id },
          data: { status: "REFUNDED" },
        });
        const refundedTotal = money(
          Number(record.sale.refundedTotal.toString()) + Number(amount.toString()),
        );
        await tx.sale.update({
          where: { id: record.saleId },
          data: {
            refundedTotal,
            paymentStatus:
              refundedTotal.gte(Number(record.sale.grandTotal.toString())) ? "REFUNDED" : "PAID",
          },
        });
        await syncSaleReturnState(tx, record.saleId);
      });

      await writeAudit({
        userId: auth.user.id,
        action: "CUSTOMER_REFUND_PROCESSED",
        module: "customer_returns",
        entityType: "customer_return",
        entityId: id,
        after: { method: body.method },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });

      const record = await prisma.customerReturn.findUnique({
        where: { id },
        include: returnInclude(),
      });
      if (!record) throw errors.notFound("Customer return");
      return ok(reply, presentCustomerReturn(record));
    },
  );
}
