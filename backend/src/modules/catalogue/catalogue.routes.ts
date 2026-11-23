import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requirePermission } from "../../auth/session.js";
import { writeAudit } from "../../lib/audit.js";
import { errors } from "../../lib/errors.js";
import { created, ok, okPage, parse } from "../../lib/http.js";
import { paginationArgs, paginationSchema, pageMeta, idParamSchema } from "../../lib/pagination.js";
import { prisma } from "../../lib/prisma.js";
import { presentBatch, presentCategory, presentMedicine } from "../../presenters/index.js";
import { getOperationalContext } from "../../services/settings.service.js";
import { clientIp } from "../../plugins/auth-types.js";

const optionalText = (max = 500) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().trim().max(max).optional(),
  );

const categoryBody = z.object({
  name: z.string().trim().min(2).max(120),
  description: optionalText(1000),
  icon: optionalText(60),
  color: optionalText(40),
  isActive: z.boolean().optional(),
});

const medicineBody = z.object({
  name: z.string().trim().min(2).max(200),
  genericFormula: z.string().trim().min(2).max(300),
  brandName: optionalText(200),
  categoryId: z.string().uuid(),
  manufacturer: optionalText(200),
  barcode: optionalText(64),
  description: optionalText(2000),
  dosage: optionalText(80),
  unitType: z.string().trim().max(60).optional(),
  packSize: optionalText(80),
  minStockThreshold: z.coerce.number().int().min(0).max(1_000_000).optional(),
  expiryAlertDays: z.coerce.number().int().min(1).max(730).optional().nullable(),
  defaultPurchasePrice: z.coerce.number().min(0).max(10_000_000).optional(),
  defaultMrp: z.coerce.number().min(0).max(10_000_000).optional(),
  isActive: z.boolean().optional(),
});

const medicineQuery = paginationSchema.extend({
  categoryId: z.string().uuid().optional(),
  status: z.enum(["all", "in", "low", "out", "expiring"]).default("all"),
  active: z.enum(["all", "true", "false"]).default("true"),
});

export async function catalogueRoutes(app: FastifyInstance): Promise<void> {
  // -------------------------------------------------------------------------
  // Categories
  // -------------------------------------------------------------------------
  app.get(
    "/categories",
    { schema: { tags: ["categories"], summary: "List dosage categories with live stock totals" } },
    async (request, reply) => {
      requirePermission(request, "categories.view");
      const context = await getOperationalContext();
      const query = parse(
        z.object({
          includeArchived: z.enum(["true", "false"]).default("false"),
        }),
        request.query,
      );
      const rows = await prisma.$queryRaw<
        Array<{
          id: string;
          name: string;
          description: string | null;
          icon: string | null;
          color: string | null;
          is_active: boolean;
          created_at: Date;
          updated_at: Date;
          medicine_count: number;
          total_stock: number;
        }>
      >`
        SELECT c.id, c.name, c.description, c.icon, c.color, c.is_active, c.created_at, c.updated_at,
               COUNT(DISTINCT m.id)::int AS medicine_count,
               COALESCE(SUM(sb.qty), 0)::int AS total_stock
        FROM categories c
        LEFT JOIN medicines m ON m.category_id = c.id AND m.is_active = true
        LEFT JOIN (
          SELECT medicine_id, SUM(current_qty)::int AS qty
          FROM medicine_batches
          WHERE status = 'ACTIVE' AND current_qty > 0 AND expiry_date > ${context.today}::date
          GROUP BY medicine_id
        ) sb ON sb.medicine_id = m.id
        WHERE (${query.includeArchived === "true"}::boolean OR c.is_active = true)
        GROUP BY c.id
        ORDER BY c.name ASC
      `;
      return ok(
        reply,
        rows.map((row) =>
          presentCategory({
            id: row.id,
            name: row.name,
            description: row.description,
            icon: row.icon,
            color: row.color,
            isActive: row.is_active,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
            medicines: Array.from({ length: row.medicine_count }, () => ({ id: "" })),
            totalStock: row.total_stock,
          }),
        ),
      );
    },
  );

  app.post(
    "/categories",
    { schema: { tags: ["categories"], summary: "Create a category" } },
    async (request, reply) => {
      const auth = requirePermission(request, "categories.manage");
      const body = parse(categoryBody, request.body);
      const existing = await prisma.category.findFirst({
        where: { name: { equals: body.name, mode: "insensitive" } },
      });
      if (existing) throw errors.duplicate("A category with this name already exists");
      const category = await prisma.category.create({
        data: {
          name: body.name,
          description: body.description ?? null,
          icon: body.icon ?? null,
          color: body.color ?? null,
          isActive: body.isActive ?? true,
        },
      });
      await writeAudit({
        userId: auth.user.id,
        action: "CATEGORY_CREATED",
        module: "categories",
        entityType: "category",
        entityId: category.id,
        after: category,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return created(reply, presentCategory(category));
    },
  );

  app.get(
    "/categories/:id",
    { schema: { tags: ["categories"], summary: "Get a category" } },
    async (request, reply) => {
      requirePermission(request, "categories.view");
      const { id } = parse(idParamSchema, request.params);
      const category = await prisma.category.findUnique({
        where: { id },
        include: { _count: { select: { medicines: true } } },
      });
      if (!category) throw errors.notFound("Category");
      return ok(
        reply,
        presentCategory({
          ...category,
          medicines: Array.from({ length: category._count.medicines }, () => ({ id: "" })),
        }),
      );
    },
  );

  app.patch(
    "/categories/:id",
    { schema: { tags: ["categories"], summary: "Update a category" } },
    async (request, reply) => {
      const auth = requirePermission(request, "categories.manage");
      const { id } = parse(idParamSchema, request.params);
      const body = parse(categoryBody.partial(), request.body);
      const existing = await prisma.category.findUnique({ where: { id } });
      if (!existing) throw errors.notFound("Category");
      if (body.name) {
        const duplicate = await prisma.category.findFirst({
          where: { name: { equals: body.name, mode: "insensitive" }, id: { not: id } },
        });
        if (duplicate) throw errors.duplicate("A category with this name already exists");
      }
      const category = await prisma.category.update({
        where: { id },
        data: {
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.description !== undefined ? { description: body.description ?? null } : {}),
          ...(body.icon !== undefined ? { icon: body.icon ?? null } : {}),
          ...(body.color !== undefined ? { color: body.color ?? null } : {}),
          ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        },
      });
      await writeAudit({
        userId: auth.user.id,
        action: "CATEGORY_UPDATED",
        module: "categories",
        entityType: "category",
        entityId: id,
        before: existing,
        after: category,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return ok(reply, presentCategory(category));
    },
  );

  app.delete(
    "/categories/:id",
    {
      schema: {
        tags: ["categories"],
        summary: "Archive a category (blocked while medicines are assigned)",
      },
    },
    async (request, reply) => {
      const auth = requirePermission(request, "categories.manage");
      const { id } = parse(idParamSchema, request.params);
      const category = await prisma.category.findUnique({
        where: { id },
        include: { _count: { select: { medicines: true } } },
      });
      if (!category) throw errors.notFound("Category");
      if (category._count.medicines > 0) {
        throw errors.conflict(
          "This category still contains medicines. Reassign or archive those medicines first.",
        );
      }
      await prisma.category.update({ where: { id }, data: { isActive: false } });
      await writeAudit({
        userId: auth.user.id,
        action: "CATEGORY_ARCHIVED",
        module: "categories",
        entityType: "category",
        entityId: id,
        before: category,
        after: { isActive: false },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return ok(reply, { archived: true, id });
    },
  );

  // -------------------------------------------------------------------------
  // Medicines
  // -------------------------------------------------------------------------
  app.get(
    "/medicines",
    { schema: { tags: ["medicines"], summary: "Search and page the medicine catalogue" } },
    async (request, reply) => {
      requirePermission(request, "medicines.view");
      const query = parse(medicineQuery, request.query);
      const context = await getOperationalContext();
      const search = query.search?.trim();

      const medicines = await prisma.medicine.findMany({
        where: {
          ...(query.categoryId ? { categoryId: query.categoryId } : {}),
          ...(query.active === "true" ? { isActive: true } : {}),
          ...(query.active === "false" ? { isActive: false } : {}),
          ...(search
            ? {
                OR: [
                  { name: { contains: search, mode: "insensitive" } },
                  { genericFormula: { contains: search, mode: "insensitive" } },
                  { brandName: { contains: search, mode: "insensitive" } },
                  { barcode: { contains: search, mode: "insensitive" } },
                  { manufacturer: { contains: search, mode: "insensitive" } },
                ],
              }
            : {}),
        },
        include: {
          category: true,
          batches: {
            orderBy: { expiryDate: "asc" },
            include: { supplier: true },
          },
        },
        orderBy: { name: "asc" },
      });

      const presented = medicines.map((medicine) =>
        presentMedicine(medicine, {
          today: context.today,
          expiryLeadDays: context.expiryLeadDays,
        }),
      );

      const filtered =
        query.status === "all"
          ? presented
          : presented.filter((medicine) => {
              if (query.status === "in") return medicine.totalStock > 0;
              if (query.status === "low")
                return medicine.totalStock > 0 && medicine.totalStock <= medicine.minThreshold;
              if (query.status === "out") return medicine.totalStock <= 0;
              return medicine.status === "Expiring Soon";
            });

      const total = filtered.length;
      const page = filtered.slice(
        (query.page - 1) * query.pageSize,
        query.page * query.pageSize,
      );
      return okPage(reply, page, pageMeta(query, total));
    },
  );

  app.post(
    "/medicines",
    { schema: { tags: ["medicines"], summary: "Create a medicine" } },
    async (request, reply) => {
      const auth = requirePermission(request, "medicines.manage");
      const body = parse(medicineBody, request.body);
      const category = await prisma.category.findUnique({ where: { id: body.categoryId } });
      if (!category) throw errors.validation("The selected category does not exist");
      if (body.barcode) {
        const duplicate = await prisma.medicine.findFirst({ where: { barcode: body.barcode } });
        if (duplicate) throw errors.duplicate("This barcode is already assigned to a medicine");
      }
      const context = await getOperationalContext();
      const medicine = await prisma.medicine.create({
        data: {
          name: body.name,
          genericFormula: body.genericFormula,
          brandName: body.brandName ?? null,
          categoryId: body.categoryId,
          manufacturer: body.manufacturer ?? null,
          barcode: body.barcode ?? null,
          description: body.description ?? null,
          dosage: body.dosage ?? null,
          unitType: body.unitType ?? "Pack",
          packSize: body.packSize ?? null,
          minStockThreshold: body.minStockThreshold ?? null,
          expiryAlertDays: body.expiryAlertDays ?? null,
          defaultPurchasePrice: body.defaultPurchasePrice ?? 0,
          defaultMrp: body.defaultMrp ?? 0,
          isActive: body.isActive ?? true,
        },
        include: { category: true, batches: true },
      });
      await writeAudit({
        userId: auth.user.id,
        action: "MEDICINE_CREATED",
        module: "medicines",
        entityType: "medicine",
        entityId: medicine.id,
        after: medicine,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return created(
        reply,
        presentMedicine(medicine, {
          today: context.today,
          expiryLeadDays: context.expiryLeadDays,
        }),
      );
    },
  );

  app.get(
    "/medicines/:id",
    { schema: { tags: ["medicines"], summary: "Get a medicine with its batches" } },
    async (request, reply) => {
      requirePermission(request, "medicines.view");
      const { id } = parse(idParamSchema, request.params);
      const context = await getOperationalContext();
      const medicine = await prisma.medicine.findUnique({
        where: { id },
        include: {
          category: true,
          batches: { orderBy: { expiryDate: "asc" }, include: { supplier: true } },
        },
      });
      if (!medicine) throw errors.notFound("Medicine");
      return ok(
        reply,
        presentMedicine(medicine, {
          today: context.today,
          expiryLeadDays: context.expiryLeadDays,
        }),
      );
    },
  );

  app.patch(
    "/medicines/:id",
    { schema: { tags: ["medicines"], summary: "Update a medicine" } },
    async (request, reply) => {
      const auth = requirePermission(request, "medicines.manage");
      const { id } = parse(idParamSchema, request.params);
      const body = parse(medicineBody.partial(), request.body);
      const existing = await prisma.medicine.findUnique({ where: { id } });
      if (!existing) throw errors.notFound("Medicine");
      if (body.categoryId) {
        const category = await prisma.category.findUnique({ where: { id: body.categoryId } });
        if (!category) throw errors.validation("The selected category does not exist");
      }
      if (body.barcode) {
        const duplicate = await prisma.medicine.findFirst({
          where: { barcode: body.barcode, id: { not: id } },
        });
        if (duplicate) throw errors.duplicate("This barcode is already assigned to a medicine");
      }
      const context = await getOperationalContext();
      const medicine = await prisma.medicine.update({
        where: { id },
        data: {
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.genericFormula !== undefined ? { genericFormula: body.genericFormula } : {}),
          ...(body.brandName !== undefined ? { brandName: body.brandName ?? null } : {}),
          ...(body.categoryId !== undefined ? { categoryId: body.categoryId } : {}),
          ...(body.manufacturer !== undefined ? { manufacturer: body.manufacturer ?? null } : {}),
          ...(body.barcode !== undefined ? { barcode: body.barcode ?? null } : {}),
          ...(body.description !== undefined ? { description: body.description ?? null } : {}),
          ...(body.dosage !== undefined ? { dosage: body.dosage ?? null } : {}),
          ...(body.unitType !== undefined ? { unitType: body.unitType } : {}),
          ...(body.packSize !== undefined ? { packSize: body.packSize ?? null } : {}),
          ...(body.minStockThreshold !== undefined
            ? { minStockThreshold: body.minStockThreshold }
            : {}),
          ...(body.expiryAlertDays !== undefined
            ? { expiryAlertDays: body.expiryAlertDays ?? null }
            : {}),
          ...(body.defaultPurchasePrice !== undefined
            ? { defaultPurchasePrice: body.defaultPurchasePrice }
            : {}),
          ...(body.defaultMrp !== undefined ? { defaultMrp: body.defaultMrp } : {}),
          ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        },
        include: {
          category: true,
          batches: { orderBy: { expiryDate: "asc" }, include: { supplier: true } },
        },
      });
      await writeAudit({
        userId: auth.user.id,
        action: "MEDICINE_UPDATED",
        module: "medicines",
        entityType: "medicine",
        entityId: id,
        before: existing,
        after: medicine,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return ok(
        reply,
        presentMedicine(medicine, {
          today: context.today,
          expiryLeadDays: context.expiryLeadDays,
        }),
      );
    },
  );

  app.delete(
    "/medicines/:id",
    {
      schema: {
        tags: ["medicines"],
        summary: "Archive a medicine (historical records are preserved)",
      },
    },
    async (request, reply) => {
      const auth = requirePermission(request, "medicines.manage");
      const { id } = parse(idParamSchema, request.params);
      const existing = await prisma.medicine.findUnique({ where: { id } });
      if (!existing) throw errors.notFound("Medicine");
      await prisma.medicine.update({ where: { id }, data: { isActive: false } });
      await writeAudit({
        userId: auth.user.id,
        action: "MEDICINE_ARCHIVED",
        module: "medicines",
        entityType: "medicine",
        entityId: id,
        before: existing,
        after: { isActive: false },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return ok(reply, { archived: true, id });
    },
  );

  app.get(
    "/medicines/:id/batches",
    { schema: { tags: ["medicines"], summary: "List batches for a medicine" } },
    async (request, reply) => {
      requirePermission(request, "batches.view");
      const { id } = parse(idParamSchema, request.params);
      const context = await getOperationalContext();
      const medicine = await prisma.medicine.findUnique({ where: { id }, include: { category: true } });
      if (!medicine) throw errors.notFound("Medicine");
      const batches = await prisma.medicineBatch.findMany({
        where: { medicineId: id },
        include: { supplier: true },
        orderBy: { expiryDate: "asc" },
      });
      return ok(
        reply,
        batches.map((batch) =>
          presentBatch(
            { ...batch, medicine },
            { today: context.today, expiryLeadDays: context.expiryLeadDays },
          ),
        ),
      );
    },
  );

  app.get(
    "/medicines/:id/movements",
    { schema: { tags: ["inventory"], summary: "Stock movement ledger for a medicine" } },
    async (request, reply) => {
      requirePermission(request, "inventory.view");
      const { id } = parse(idParamSchema, request.params);
      const query = parse(paginationSchema, request.query);
      const where = { medicineId: id };
      const [total, movements] = await Promise.all([
        prisma.stockMovement.count({ where }),
        prisma.stockMovement.findMany({
          where,
          orderBy: { createdAt: "desc" },
          ...paginationArgs(query),
          include: { batch: { select: { batchNumber: true } } },
        }),
      ]);
      return okPage(
        reply,
        movements.map((movement) => ({
          id: movement.id,
          type: movement.type,
          quantityChange: movement.quantityChange,
          previousQty: movement.previousQty,
          newQty: movement.newQty,
          batchNumber: movement.batch?.batchNumber ?? null,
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
}
