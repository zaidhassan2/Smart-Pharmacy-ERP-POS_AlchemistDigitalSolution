import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requirePermission } from "../../auth/session.js";
import { writeAudit } from "../../lib/audit.js";
import { isDateOnlyString, parseDateOnly } from "../../lib/dates.js";
import { errors } from "../../lib/errors.js";
import { created, ok, okPage, parse } from "../../lib/http.js";
import { paginationArgs, paginationSchema, pageMeta } from "../../lib/pagination.js";
import { prisma } from "../../lib/prisma.js";
import { presentBatch, presentMedicine } from "../../presenters/index.js";
import { createBatchWithMovement } from "../../services/batch.service.js";
import { recordMovement } from "../../services/inventory.service.js";
import { getOperationalContext } from "../../services/settings.service.js";
import { clientIp } from "../../plugins/auth-types.js";

const dateOnly = z
  .string()
  .refine((value) => isDateOnlyString(value), "Expected a date in YYYY-MM-DD format")
  .transform((value) => parseDateOnly(value));

const newMedicineSchema = z.object({
  name: z.string().trim().min(2).max(200),
  genericFormula: z.string().trim().min(2).max(300),
  categoryId: z.string().uuid(),
  manufacturer: z.string().trim().max(200).optional(),
  dosage: z.string().trim().max(80).optional(),
  barcode: z.string().trim().max(64).optional(),
  minStockThreshold: z.coerce.number().int().min(0).optional(),
});

const manualEntrySchema = z
  .object({
    medicineId: z.string().uuid().optional(),
    newMedicine: newMedicineSchema.optional(),
    supplierId: z.string().uuid().optional(),
    batchNumber: z.string().trim().min(1).max(80),
    mfgDate: dateOnly.optional(),
    expiryDate: dateOnly,
    quantity: z.coerce.number().int().positive().max(1_000_000),
    purchasePrice: z.coerce.number().min(0).max(10_000_000),
    mrp: z.coerce.number().min(0).max(10_000_000),
    location: z.string().trim().max(80).optional(),
    invoiceRef: z.string().trim().max(80).optional(),
    reason: z.string().trim().max(300).optional(),
  })
  .refine((value) => Boolean(value.medicineId) !== Boolean(value.newMedicine), {
    message: "Provide either an existing medicineId or a newMedicine payload",
  });

const ADJUSTMENT_KINDS = ["ADJUSTMENT", "DAMAGE", "EXPIRY", "COUNT"] as const;

const adjustmentSchema = z
  .object({
    batchId: z.string().uuid(),
    kind: z.enum(ADJUSTMENT_KINDS).default("ADJUSTMENT"),
    direction: z.enum(["IN", "OUT"]).optional(),
    quantity: z.coerce.number().int().positive().max(1_000_000).optional(),
    countedQuantity: z.coerce.number().int().min(0).max(1_000_000).optional(),
    reason: z.string().trim().min(3).max(300),
  })
  .superRefine((value, ctx) => {
    if (value.kind === "COUNT") {
      if (value.countedQuantity === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["countedQuantity"],
          message: "A physical count requires the counted quantity",
        });
      }
      return;
    }
    if (!value.direction || value.quantity === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["direction"],
        message: "Direction and quantity are required for this adjustment kind",
      });
    }
  });

const inventoryQuery = paginationSchema.extend({
  medicineId: z.string().uuid().optional(),
  supplierId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  status: z.enum(["all", "saleable", "expired", "quarantined", "depleted"]).default("all"),
  expiryWithinDays: z.coerce.number().int().min(0).max(730).optional(),
});

export async function inventoryRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/inventory",
    {
      schema: {
        tags: ["inventory"],
        summary: "Batch-level inventory with saleable/expired/quarantined filters",
      },
    },
    async (request, reply) => {
      requirePermission(request, "inventory.view");
      const query = parse(inventoryQuery, request.query);
      const context = await getOperationalContext();
      const search = query.search?.trim();

      const where = {
        ...(query.medicineId ? { medicineId: query.medicineId } : {}),
        ...(query.supplierId ? { supplierId: query.supplierId } : {}),
        ...(query.categoryId ? { medicine: { categoryId: query.categoryId } } : {}),
        ...(search
          ? {
              OR: [
                { batchNumber: { contains: search, mode: "insensitive" as const } },
                { medicine: { name: { contains: search, mode: "insensitive" as const } } },
                {
                  medicine: {
                    genericFormula: { contains: search, mode: "insensitive" as const },
                  },
                },
              ],
            }
          : {}),
      };

      const batches = await prisma.medicineBatch.findMany({
        where,
        include: {
          medicine: { include: { category: true } },
          supplier: true,
        },
        orderBy: [{ expiryDate: "asc" }, { batchNumber: "asc" }],
      });

      const presented = batches.map((batch) => ({
        ...presentBatch(batch, {
          today: context.today,
          expiryLeadDays: context.expiryLeadDays,
        }),
        medicineName: batch.medicine.name,
        category: batch.medicine.category.name,
        categoryId: batch.medicine.categoryId,
        medicineStatus: batch.medicine.isActive,
      }));

      const filtered = presented.filter((batch) => {
        if (query.status === "saleable")
          return batch.status === "Active" || batch.status === "Expiring Soon";
        if (query.status === "expired") return batch.status === "Expired";
        if (query.status === "quarantined") return batch.status === "Quarantined";
        if (query.status === "depleted") return batch.status === "Depleted";
        return true;
      });

      const withExpiryFilter =
        query.expiryWithinDays == null
          ? filtered
          : filtered.filter(
              (batch) =>
                batch.daysToExpiry >= 0 && batch.daysToExpiry <= query.expiryWithinDays!,
            );

      const total = withExpiryFilter.length;
      const page = withExpiryFilter.slice(
        (query.page - 1) * query.pageSize,
        query.page * query.pageSize,
      );

      return okPage(reply, page, pageMeta(query, total));
    },
  );

  app.get(
    "/inventory/valuation",
    { schema: { tags: ["inventory"], summary: "Inventory valuation by category" } },
    async (request, reply) => {
      requirePermission(request, "reports.inventory");
      const context = await getOperationalContext();
      const rows = await prisma.$queryRaw<
        Array<{
          category_id: string;
          category_name: string;
          quantity: number;
          cost_value: string;
          retail_value: string;
        }>
      >`
        SELECT c.id AS category_id, c.name AS category_name,
               COALESCE(SUM(b.current_qty), 0)::int AS quantity,
               COALESCE(SUM(b.current_qty * b.purchase_price), 0)::numeric(16,2)::text AS cost_value,
               COALESCE(SUM(b.current_qty * b.mrp), 0)::numeric(16,2)::text AS retail_value
        FROM categories c
        LEFT JOIN medicines m ON m.category_id = c.id AND m.is_active = true
        LEFT JOIN medicine_batches b ON b.medicine_id = m.id
          AND b.status = 'ACTIVE' AND b.current_qty > 0 AND b.expiry_date > ${context.today}::date
        GROUP BY c.id, c.name
        ORDER BY c.name ASC
      `;
      const totals = rows.reduce(
        (acc, row) => ({
          quantity: acc.quantity + row.quantity,
          costValue: acc.costValue + Number(row.cost_value),
          retailValue: acc.retailValue + Number(row.retail_value),
        }),
        { quantity: 0, costValue: 0, retailValue: 0 },
      );
      return ok(reply, {
        currency: context.currency,
        totals: {
          quantity: totals.quantity,
          costValue: Math.round(totals.costValue * 100) / 100,
          retailValue: Math.round(totals.retailValue * 100) / 100,
        },
        categories: rows.map((row) => ({
          categoryId: row.category_id,
          categoryName: row.category_name,
          quantity: row.quantity,
          costValue: Number(row.cost_value),
          retailValue: Number(row.retail_value),
        })),
      });
    },
  );

  app.get(
    "/inventory/movements",
    { schema: { tags: ["inventory"], summary: "Stock movement ledger" } },
    async (request, reply) => {
      requirePermission(request, "inventory.view");
      const query = parse(
        paginationSchema.extend({
          medicineId: z.string().uuid().optional(),
          batchId: z.string().uuid().optional(),
          type: z.string().optional(),
          from: z.coerce.date().optional(),
          to: z.coerce.date().optional(),
        }),
        request.query,
      );
      const where = {
        ...(query.medicineId ? { medicineId: query.medicineId } : {}),
        ...(query.batchId ? { batchId: query.batchId } : {}),
        ...(query.type ? { type: query.type as never } : {}),
        ...(query.from || query.to
          ? {
              createdAt: {
                ...(query.from ? { gte: query.from } : {}),
                ...(query.to ? { lte: query.to } : {}),
              },
            }
          : {}),
      };
      const [total, movements] = await Promise.all([
        prisma.stockMovement.count({ where }),
        prisma.stockMovement.findMany({
          where,
          orderBy: { createdAt: "desc" },
          ...paginationArgs(query),
          include: {
            medicine: { select: { name: true } },
            batch: { select: { batchNumber: true } },
          },
        }),
      ]);
      return okPage(
        reply,
        movements.map((movement) => ({
          id: movement.id,
          medicineId: movement.medicineId,
          medicineName: movement.medicine.name,
          batchId: movement.batchId,
          batchNumber: movement.batch?.batchNumber ?? null,
          type: movement.type,
          quantityChange: movement.quantityChange,
          previousQty: movement.previousQty,
          newQty: movement.newQty,
          referenceType: movement.referenceType,
          referenceId: movement.referenceId,
          reason: movement.reason,
          userId: movement.userId,
          createdAt: movement.createdAt.toISOString(),
        })),
        pageMeta(query, total),
      );
    },
  );

  app.post(
    "/inventory/manual-entry",
    { schema: { tags: ["inventory"], summary: "Receive a manual stock batch" } },
    async (request, reply) => {
      const auth = requirePermission(request, "inventory.manage");
      const body = parse(manualEntrySchema, request.body);
      const context = await getOperationalContext();

      if (body.expiryDate.getTime() <= context.today.getTime()) {
        throw errors.validation("Cannot receive stock into an already expired batch");
      }
      if (body.supplierId) {
        const supplier = await prisma.supplier.findUnique({ where: { id: body.supplierId } });
        if (!supplier || !supplier.isActive) {
          throw errors.validation("The selected supplier is not active");
        }
      }

      const result = await prisma.$transaction(async (tx) => {
        let medicineId = body.medicineId;
        if (body.newMedicine) {
          const category = await tx.category.findUnique({
            where: { id: body.newMedicine.categoryId },
          });
          if (!category) throw errors.validation("The selected category does not exist");
          if (body.newMedicine.barcode) {
            const duplicate = await tx.medicine.findFirst({
              where: { barcode: body.newMedicine.barcode },
            });
            if (duplicate) throw errors.duplicate("This barcode is already assigned");
          }
          const medicine = await tx.medicine.create({
            data: {
              name: body.newMedicine.name,
              genericFormula: body.newMedicine.genericFormula,
              categoryId: body.newMedicine.categoryId,
              manufacturer: body.newMedicine.manufacturer ?? null,
              dosage: body.newMedicine.dosage ?? null,
              barcode: body.newMedicine.barcode ?? null,
              minStockThreshold: body.newMedicine.minStockThreshold ?? null,
              defaultPurchasePrice: body.purchasePrice,
              defaultMrp: body.mrp,
            },
          });
          medicineId = medicine.id;
        }
        if (!medicineId) throw errors.validation("A medicine is required");
        const medicine = await tx.medicine.findUnique({ where: { id: medicineId } });
        if (!medicine) throw errors.notFound("Medicine");

        const batch = await createBatchWithMovement(tx, {
          medicineId,
          supplierId: body.supplierId ?? null,
          batchNumber: body.batchNumber,
          mfgDate: body.mfgDate ?? null,
          expiryDate: body.expiryDate,
          quantity: body.quantity,
          purchasePrice: body.purchasePrice,
          mrp: body.mrp,
          location: body.location ?? null,
          userId: auth.user.id,
          referenceType: "MANUAL_ENTRY",
          referenceId: body.invoiceRef ?? null,
          reason: body.reason ?? "Manual goods inward",
          movementType: "PURCHASE_RECEIPT",
        });

        return { batch, medicineId };
      });

      await writeAudit({
        userId: auth.user.id,
        action: "STOCK_RECEIVED_MANUAL",
        module: "inventory",
        entityType: "medicine_batch",
        entityId: result.batch.id,
        after: {
          medicineId: result.medicineId,
          batchNumber: result.batch.batchNumber,
          quantity: body.quantity,
          expiryDate: body.expiryDate.toISOString().slice(0, 10),
        },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });

      const medicine = await prisma.medicine.findUnique({
        where: { id: result.medicineId },
        include: {
          category: true,
          batches: { orderBy: { expiryDate: "asc" }, include: { supplier: true } },
        },
      });
      return created(reply, {
        batch: presentBatch(result.batch, {
          today: context.today,
          expiryLeadDays: context.expiryLeadDays,
        }),
        medicine: medicine
          ? presentMedicine(medicine, {
              today: context.today,
              expiryLeadDays: context.expiryLeadDays,
            })
          : null,
      });
    },
  );

  app.post(
    "/inventory/adjustments",
    {
      schema: {
        tags: ["inventory"],
        summary:
          "Adjust batch stock: generic in/out, damage or expiry write-off, physical count correction",
      },
    },
    async (request, reply) => {
      const auth = requirePermission(request, "inventory.manage");
      const body = parse(adjustmentSchema, request.body);
      const context = await getOperationalContext();

      const result = await prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<
          Array<{ id: string; medicine_id: string; current_qty: number; status: string }>
        >`
          SELECT id, medicine_id, current_qty, status FROM medicine_batches
          WHERE id = ${body.batchId}::text FOR UPDATE
        `;
        const batch = locked[0];
        if (!batch) throw errors.notFound("Batch");
        const previous = batch.current_qty;
        const delta =
          body.kind === "COUNT"
            ? (body.countedQuantity ?? 0) - previous
            : body.direction === "IN"
              ? (body.quantity ?? 0)
              : -(body.quantity ?? 0);
        if (body.kind === "COUNT" && delta === 0) {
          throw errors.validation("Counted quantity matches the current stock; nothing to adjust");
        }
        const next = previous + delta;
        if (next < 0) {
          throw errors.insufficientStock(
            `Only ${previous} unit(s) remain in this batch; cannot remove ${Math.abs(delta)}`,
          );
        }
        const updated = await tx.medicineBatch.update({
          where: { id: body.batchId },
          data: {
            currentQty: next,
            ...(next === 0 && batch.status === "ACTIVE" ? { status: "DEPLETED" as const } : {}),
            ...(next > 0 && batch.status === "DEPLETED" ? { status: "ACTIVE" as const } : {}),
          },
        });
        const movementType =
          body.kind === "DAMAGE"
            ? ("DAMAGE" as const)
            : body.kind === "EXPIRY"
              ? ("EXPIRY_WRITE_OFF" as const)
              : delta >= 0
                ? ("STOCK_ADJUSTMENT_IN" as const)
                : ("STOCK_ADJUSTMENT_OUT" as const);
        await recordMovement(tx, {
          medicineId: batch.medicine_id,
          batchId: body.batchId,
          type: movementType,
          quantityChange: delta,
          previousQty: previous,
          newQty: next,
          referenceType: "ADJUSTMENT",
          referenceId: updated.id,
          reason:
            body.kind === "COUNT"
              ? `Physical count correction: counted ${body.countedQuantity} vs system ${previous}. ${body.reason}`
              : `${body.kind === "DAMAGE" ? "Damage write-off" : body.kind === "EXPIRY" ? "Expiry write-off" : body.direction === "IN" ? "Stock increase" : "Stock decrease"}: ${body.reason}`,
          userId: auth.user.id,
        });
        return { batch: updated, previous, next, movementType };
      });

      await writeAudit({
        userId: auth.user.id,
        action: "STOCK_ADJUSTED",
        module: "inventory",
        entityType: "medicine_batch",
        entityId: result.batch.id,
        after: {
          kind: body.kind,
          direction: body.direction ?? null,
          quantity: body.quantity ?? null,
          countedQuantity: body.countedQuantity ?? null,
          previousQty: result.previous,
          newQty: result.next,
          movementType: result.movementType,
          reason: body.reason,
        },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });

      return ok(reply, {
        batch: presentBatch(result.batch, {
          today: context.today,
          expiryLeadDays: context.expiryLeadDays,
        }),
        previousQty: result.previous,
        newQty: result.next,
        movementType: result.movementType,
      });
    },
  );

  app.get(
    "/inventory/low-stock",
    { schema: { tags: ["inventory"], summary: "Medicines at or below their minimum threshold" } },
    async (request, reply) => {
      requirePermission(request, "inventory.view");
      const context = await getOperationalContext();
      const medicines = await prisma.medicine.findMany({
        where: { isActive: true },
        include: {
          category: true,
          batches: { orderBy: { expiryDate: "asc" }, include: { supplier: true } },
        },
        orderBy: { name: "asc" },
      });
      const presented = medicines.map((medicine) =>
        presentMedicine(medicine, {
          today: context.today,
          expiryLeadDays: context.expiryLeadDays,
        }),
      );
      const low = presented
        .filter((medicine) => medicine.totalStock <= Math.max(medicine.minThreshold, context.lowStockThreshold))
        .map((medicine) => ({
          ...medicine,
          threshold: Math.max(medicine.minThreshold, context.lowStockThreshold),
          shortage: Math.max(
            0,
            Math.max(medicine.minThreshold, context.lowStockThreshold) - medicine.totalStock,
          ),
          suggestedReorderQty:
            Math.max(medicine.minThreshold, context.lowStockThreshold) * 2 -
            medicine.totalStock,
        }));
      return ok(reply, low);
    },
  );

  app.get(
    "/inventory/expiry",
    { schema: { tags: ["inventory"], summary: "Expired and expiring batches" } },
    async (request, reply) => {
      requirePermission(request, "inventory.view");
      const context = await getOperationalContext();
      const query = parse(
        z.object({ withinDays: z.coerce.number().int().min(0).max(730).default(90) }),
        request.query,
      );
      const batches = await prisma.medicineBatch.findMany({
        where: {
          currentQty: { gt: 0 },
          expiryDate: {
            lte: new Date(context.today.getTime() + query.withinDays * 86_400_000),
          },
          status: { in: ["ACTIVE", "QUARANTINED"] },
        },
        include: { medicine: { include: { category: true } }, supplier: true },
        orderBy: { expiryDate: "asc" },
      });
      return ok(
        reply,
        batches.map((batch) => ({
          ...presentBatch(batch, {
            today: context.today,
            expiryLeadDays: context.expiryLeadDays,
          }),
          medicineName: batch.medicine.name,
          category: batch.medicine.category.name,
          valuation:
            Math.round(batch.currentQty * Number(batch.purchasePrice.toString()) * 100) / 100,
        })),
      );
    },
  );
}
