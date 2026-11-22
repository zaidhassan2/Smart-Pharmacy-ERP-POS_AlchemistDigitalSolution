import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requirePermission } from "../../auth/session.js";
import { writeAudit } from "../../lib/audit.js";
import { errors } from "../../lib/errors.js";
import { created, ok, okPage, parse } from "../../lib/http.js";
import { money, sumMoney } from "../../lib/money.js";
import { paginationArgs, paginationSchema, pageMeta, idParamSchema } from "../../lib/pagination.js";
import { prisma } from "../../lib/prisma.js";
import { presentSupplierReturn } from "../../presenters/index.js";
import { recordMovement } from "../../services/inventory.service.js";
import { getOperationalContext, nextDocumentNumber } from "../../services/settings.service.js";
import { clientIp } from "../../plugins/auth-types.js";

const reasonSchema = z.enum([
  "EXPIRED",
  "NEAR_EXPIRY",
  "DAMAGED",
  "DEFECTIVE",
  "RECALL",
  "OTHER",
]);

const createSchema = z.object({
  supplierId: z.string().uuid(),
  reason: reasonSchema,
  items: z
    .array(
      z.object({
        batchId: z.string().uuid(),
        quantity: z.coerce.number().int().positive().max(1_000_000),
        reason: reasonSchema.optional(),
      }),
    )
    .min(1, "Select at least one batch to return"),
});

const transitionSchema = z.object({ note: z.string().trim().max(500).optional() });

function includeReturn() {
  return {
    supplier: true,
    processedBy: { select: { name: true } },
    items: { include: { medicine: true, batch: true } },
    debitNote: true,
  } as const;
}

export async function supplierReturnRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/supplier-returns",
    { schema: { tags: ["supplier-returns"], summary: "List supplier returns / debit notes" } },
    async (request, reply) => {
      requirePermission(request, "supplier_returns.view");
      const query = parse(
        paginationSchema.extend({
          supplierId: z.string().uuid().optional(),
          status: z.enum(["all", "DRAFT", "CONFIRMED", "CREDITED", "SETTLED"]).default("all"),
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
                { returnNumber: { contains: search, mode: "insensitive" as const } },
                { supplier: { name: { contains: search, mode: "insensitive" as const } } },
                { debitNote: { debitNoteNumber: { contains: search, mode: "insensitive" as const } } },
              ],
            }
          : {}),
      };
      const [total, records] = await Promise.all([
        prisma.supplierReturn.count({ where }),
        prisma.supplierReturn.findMany({
          where,
          include: includeReturn(),
          orderBy: { createdAt: "desc" },
          ...paginationArgs(query),
        }),
      ]);
      return okPage(reply, records.map(presentSupplierReturn), pageMeta(query, total));
    },
  );

  app.get(
    "/supplier-returns/:id",
    { schema: { tags: ["supplier-returns"], summary: "Get a supplier return" } },
    async (request, reply) => {
      requirePermission(request, "supplier_returns.view");
      const { id } = parse(idParamSchema, request.params);
      const record = await prisma.supplierReturn.findUnique({
        where: { id },
        include: includeReturn(),
      });
      if (!record) throw errors.notFound("Supplier return");
      return ok(reply, presentSupplierReturn(record));
    },
  );

  app.post(
    "/supplier-returns",
    { schema: { tags: ["supplier-returns"], summary: "Create a draft supplier return" } },
    async (request, reply) => {
      const auth = requirePermission(request, "supplier_returns.manage");
      const body = parse(createSchema, request.body);
      const context = await getOperationalContext();

      const supplier = await prisma.supplier.findUnique({ where: { id: body.supplierId } });
      if (!supplier) throw errors.validation("The selected supplier does not exist");

      const batchIds = body.items.map((item) => item.batchId);
      if (new Set(batchIds).size !== batchIds.length) {
        throw errors.validation("Each batch may only appear once in a supplier return");
      }
      const batches = await prisma.medicineBatch.findMany({
        where: { id: { in: batchIds } },
        include: { medicine: true },
      });
      if (batches.length !== batchIds.length) {
        throw errors.validation("One or more selected batches do not exist");
      }

      for (const line of body.items) {
        const batch = batches.find((candidate) => candidate.id === line.batchId)!;
        if (batch.supplierId !== body.supplierId) {
          throw errors.validation(
            `Batch ${batch.batchNumber} was not supplied by ${supplier.name}`,
          );
        }
        if (line.quantity > batch.currentQty) {
          throw errors.validation(
            `Only ${batch.currentQty} unit(s) of batch ${batch.batchNumber} remain available to return`,
          );
        }
      }

      const record = await prisma.$transaction(async (tx) => {
        const returnNumber = await nextDocumentNumber(tx, "RETURN", context.timeZone);
        return tx.supplierReturn.create({
          data: {
            returnNumber: `SR-${returnNumber}`,
            supplierId: body.supplierId,
            reason: body.reason,
            status: "DRAFT",
            totalAmount: sumMoney(
              body.items.map((line) => {
                const batch = batches.find((candidate) => candidate.id === line.batchId)!;
                return money(Number(batch.purchasePrice.toString()) * line.quantity);
              }),
            ),
            processedById: auth.user.id,
            items: {
              create: body.items.map((line) => {
                const batch = batches.find((candidate) => candidate.id === line.batchId)!;
                return {
                  medicineId: batch.medicineId,
                  batchId: batch.id,
                  quantity: line.quantity,
                  purchasePrice: batch.purchasePrice,
                  totalAmount: money(Number(batch.purchasePrice.toString()) * line.quantity),
                  reason: line.reason ?? body.reason,
                };
              }),
            },
          },
          include: includeReturn(),
        });
      });

      await writeAudit({
        userId: auth.user.id,
        action: "SUPPLIER_RETURN_DRAFTED",
        module: "supplier_returns",
        entityType: "supplier_return",
        entityId: record.id,
        after: { returnNumber: record.returnNumber, totalAmount: record.totalAmount.toString() },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return created(reply, presentSupplierReturn(record));
    },
  );

  app.post(
    "/supplier-returns/:id/confirm",
    {
      schema: {
        tags: ["supplier-returns"],
        summary: "Confirm a supplier return, deduct stock and issue a debit note",
      },
    },
    async (request, reply) => {
      const auth = requirePermission(request, "supplier_returns.manage");
      const { id } = parse(idParamSchema, request.params);
      const context = await getOperationalContext();

      await prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<Array<{ id: string; status: string }>>`
          SELECT id, status FROM supplier_returns WHERE id = ${id}::text FOR UPDATE
        `;
        const header = locked[0];
        if (!header) throw errors.notFound("Supplier return");
        if (header.status !== "DRAFT") {
          throw errors.invalidState("Only a draft supplier return can be confirmed");
        }
        const record = await tx.supplierReturn.findUnique({
          where: { id },
          include: { items: { include: { batch: true, medicine: true } } },
        });
        if (!record) throw errors.notFound("Supplier return");

        for (const item of record.items) {
          const batchLock = await tx.$queryRaw<Array<{ current_qty: number; status: string }>>`
            SELECT current_qty, status FROM medicine_batches
            WHERE id = ${item.batchId}::text FOR UPDATE
          `;
          const batch = batchLock[0];
          if (!batch) throw errors.notFound("Batch");
          if (item.quantity > batch.current_qty) {
            throw errors.insufficientStock(
              `Batch ${item.batch.batchNumber} now has only ${batch.current_qty} unit(s) available`,
            );
          }
          const previous = batch.current_qty;
          const next = previous - item.quantity;
          await tx.medicineBatch.update({
            where: { id: item.batchId },
            data: {
              currentQty: next,
              ...(next === 0 ? { status: "DEPLETED" as const } : {}),
            },
          });
          await recordMovement(tx, {
            medicineId: item.medicineId,
            batchId: item.batchId,
            type: "SUPPLIER_RETURN",
            quantityChange: -item.quantity,
            previousQty: previous,
            newQty: next,
            referenceType: "SUPPLIER_RETURN",
            referenceId: record.id,
            reason: `Returned to supplier (${record.reason})`,
            userId: auth.user.id,
          });
        }

        const debitNoteNumber = await nextDocumentNumber(tx, "DEBIT", context.timeZone);
        await tx.debitNote.create({
          data: {
            debitNoteNumber,
            supplierReturnId: record.id,
            supplierId: record.supplierId,
            amount: record.totalAmount,
            status: "ISSUED",
            issuedById: auth.user.id,
          },
        });
        await tx.supplierReturn.update({
          where: { id },
          data: { status: "CONFIRMED" },
        });
      });

      await writeAudit({
        userId: auth.user.id,
        action: "SUPPLIER_RETURN_CONFIRMED",
        module: "supplier_returns",
        entityType: "supplier_return",
        entityId: id,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });

      const record = await prisma.supplierReturn.findUnique({
        where: { id },
        include: includeReturn(),
      });
      if (!record) throw errors.notFound("Supplier return");
      return ok(reply, presentSupplierReturn(record));
    },
  );

  app.post(
    "/supplier-returns/:id/credit",
    { schema: { tags: ["supplier-returns"], summary: "Mark the distributor credit as received" } },
    async (request, reply) => {
      const auth = requirePermission(request, "supplier_returns.manage");
      const { id } = parse(idParamSchema, request.params);
      const body = parse(transitionSchema, request.body);
      const existing = await prisma.supplierReturn.findUnique({ where: { id } });
      if (!existing) throw errors.notFound("Supplier return");
      if (existing.status !== "CONFIRMED") {
        throw errors.invalidState("Only a confirmed supplier return can be credited");
      }
      await prisma.$transaction([
        prisma.supplierReturn.update({ where: { id }, data: { status: "CREDITED" } }),
        prisma.debitNote.updateMany({
          where: { supplierReturnId: id },
          data: { status: "CREDITED" },
        }),
      ]);
      await writeAudit({
        userId: auth.user.id,
        action: "SUPPLIER_CREDIT_RECEIVED",
        module: "supplier_returns",
        entityType: "supplier_return",
        entityId: id,
        after: { note: body.note ?? null },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      const record = await prisma.supplierReturn.findUnique({
        where: { id },
        include: includeReturn(),
      });
      if (!record) throw errors.notFound("Supplier return");
      return ok(reply, presentSupplierReturn(record));
    },
  );

  app.post(
    "/supplier-returns/:id/settle",
    { schema: { tags: ["supplier-returns"], summary: "Mark the supplier return as settled" } },
    async (request, reply) => {
      const auth = requirePermission(request, "supplier_returns.manage");
      const { id } = parse(idParamSchema, request.params);
      const existing = await prisma.supplierReturn.findUnique({ where: { id } });
      if (!existing) throw errors.notFound("Supplier return");
      if (existing.status !== "CREDITED") {
        throw errors.invalidState("Only a credited supplier return can be settled");
      }
      await prisma.$transaction([
        prisma.supplierReturn.update({ where: { id }, data: { status: "SETTLED" } }),
        prisma.debitNote.updateMany({
          where: { supplierReturnId: id },
          data: { status: "SETTLED" },
        }),
      ]);
      await writeAudit({
        userId: auth.user.id,
        action: "SUPPLIER_RETURN_SETTLED",
        module: "supplier_returns",
        entityType: "supplier_return",
        entityId: id,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      const record = await prisma.supplierReturn.findUnique({
        where: { id },
        include: includeReturn(),
      });
      if (!record) throw errors.notFound("Supplier return");
      return ok(reply, presentSupplierReturn(record));
    },
  );
}
