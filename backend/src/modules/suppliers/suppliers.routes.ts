import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requirePermission } from "../../auth/session.js";
import { writeAudit } from "../../lib/audit.js";
import { errors } from "../../lib/errors.js";
import { created, ok, okPage, parse } from "../../lib/http.js";
import { paginationSchema, pageMeta, idParamSchema } from "../../lib/pagination.js";
import { prisma } from "../../lib/prisma.js";
import { presentPurchaseOrder, presentSupplier } from "../../presenters/index.js";
import { clientIp } from "../../plugins/auth-types.js";

const optionalText = (max = 300) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().trim().max(max).optional(),
  );

const supplierBody = z.object({
  name: z.string().trim().min(2).max(200),
  contactPerson: optionalText(200),
  phone: optionalText(40),
  email: z
    .preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
      z.string().email().max(320).optional(),
    ),
  address: optionalText(400),
  city: optionalText(120),
  ntn: optionalText(60),
  notes: optionalText(1000),
  isActive: z.boolean().optional(),
});

async function outstandingBalances(supplierIds: string[]): Promise<Map<string, number>> {
  if (supplierIds.length === 0) return new Map();
  const [orders, returns] = await Promise.all([
    prisma.purchaseOrder.groupBy({
      by: ["supplierId"],
      where: {
        supplierId: { in: supplierIds },
        status: { in: ["ORDERED", "PARTIALLY_RECEIVED", "RECEIVED", "COMPLETED"] },
      },
      _sum: { totalAmount: true },
    }),
    prisma.supplierReturn.groupBy({
      by: ["supplierId"],
      where: { supplierId: { in: supplierIds }, status: { in: ["CONFIRMED", "CREDITED", "SETTLED"] } },
      _sum: { totalAmount: true },
    }),
  ]);
  const map = new Map<string, number>();
  for (const id of supplierIds) map.set(id, 0);
  for (const order of orders) {
    map.set(
      order.supplierId,
      (map.get(order.supplierId) ?? 0) + Number(order._sum.totalAmount?.toString() ?? 0),
    );
  }
  for (const credit of returns) {
    map.set(
      credit.supplierId,
      (map.get(credit.supplierId) ?? 0) - Number(credit._sum.totalAmount?.toString() ?? 0),
    );
  }
  return map;
}

export async function supplierRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/suppliers",
    { schema: { tags: ["suppliers"], summary: "List suppliers" } },
    async (request, reply) => {
      requirePermission(request, "suppliers.view");
      const query = parse(
        paginationSchema.extend({
          active: z.enum(["all", "true", "false"]).default("true"),
        }),
        request.query,
      );
      const search = query.search?.trim();
      const where = {
        ...(query.active === "true" ? { isActive: true } : {}),
        ...(query.active === "false" ? { isActive: false } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: "insensitive" as const } },
                { contactPerson: { contains: search, mode: "insensitive" as const } },
                { phone: { contains: search, mode: "insensitive" as const } },
                { email: { contains: search, mode: "insensitive" as const } },
                { city: { contains: search, mode: "insensitive" as const } },
              ],
            }
          : {}),
      };
      const [total, suppliers] = await Promise.all([
        prisma.supplier.count({ where }),
        prisma.supplier.findMany({
          where,
          orderBy: { name: "asc" },
          skip: (query.page - 1) * query.pageSize,
          take: query.pageSize,
          include: { _count: { select: { purchaseOrders: true } } },
        }),
      ]);
      const balances = await outstandingBalances(suppliers.map((supplier) => supplier.id));
      return okPage(
        reply,
        suppliers.map((supplier) =>
          presentSupplier({ ...supplier, outstandingBalance: balances.get(supplier.id) ?? 0 }),
        ),
        pageMeta(query, total),
      );
    },
  );

  app.post(
    "/suppliers",
    { schema: { tags: ["suppliers"], summary: "Create a supplier" } },
    async (request, reply) => {
      const auth = requirePermission(request, "suppliers.manage");
      const body = parse(supplierBody, request.body);
      const duplicate = await prisma.supplier.findFirst({
        where: { name: { equals: body.name, mode: "insensitive" } },
      });
      if (duplicate) throw errors.duplicate("A supplier with this name already exists");
      const supplier = await prisma.supplier.create({
        data: {
          name: body.name,
          contactPerson: body.contactPerson ?? null,
          phone: body.phone ?? null,
          email: body.email ?? null,
          address: body.address ?? null,
          city: body.city ?? null,
          ntn: body.ntn ?? null,
          notes: body.notes ?? null,
          isActive: body.isActive ?? true,
        },
        include: { _count: { select: { purchaseOrders: true } } },
      });
      await writeAudit({
        userId: auth.user.id,
        action: "SUPPLIER_CREATED",
        module: "suppliers",
        entityType: "supplier",
        entityId: supplier.id,
        after: supplier,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return created(reply, presentSupplier(supplier));
    },
  );

  app.get(
    "/suppliers/:id",
    { schema: { tags: ["suppliers"], summary: "Get a supplier" } },
    async (request, reply) => {
      requirePermission(request, "suppliers.view");
      const { id } = parse(idParamSchema, request.params);
      const supplier = await prisma.supplier.findUnique({
        where: { id },
        include: { _count: { select: { purchaseOrders: true } } },
      });
      if (!supplier) throw errors.notFound("Supplier");
      const balances = await outstandingBalances([id]);
      return ok(
        reply,
        presentSupplier({ ...supplier, outstandingBalance: balances.get(id) ?? 0 }),
      );
    },
  );

  app.patch(
    "/suppliers/:id",
    { schema: { tags: ["suppliers"], summary: "Update a supplier" } },
    async (request, reply) => {
      const auth = requirePermission(request, "suppliers.manage");
      const { id } = parse(idParamSchema, request.params);
      const body = parse(supplierBody.partial(), request.body);
      const existing = await prisma.supplier.findUnique({ where: { id } });
      if (!existing) throw errors.notFound("Supplier");
      if (body.name) {
        const duplicate = await prisma.supplier.findFirst({
          where: { name: { equals: body.name, mode: "insensitive" }, id: { not: id } },
        });
        if (duplicate) throw errors.duplicate("A supplier with this name already exists");
      }
      const supplier = await prisma.supplier.update({
        where: { id },
        data: {
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.contactPerson !== undefined
            ? { contactPerson: body.contactPerson ?? null }
            : {}),
          ...(body.phone !== undefined ? { phone: body.phone ?? null } : {}),
          ...(body.email !== undefined ? { email: body.email ?? null } : {}),
          ...(body.address !== undefined ? { address: body.address ?? null } : {}),
          ...(body.city !== undefined ? { city: body.city ?? null } : {}),
          ...(body.ntn !== undefined ? { ntn: body.ntn ?? null } : {}),
          ...(body.notes !== undefined ? { notes: body.notes ?? null } : {}),
          ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        },
        include: { _count: { select: { purchaseOrders: true } } },
      });
      await writeAudit({
        userId: auth.user.id,
        action: "SUPPLIER_UPDATED",
        module: "suppliers",
        entityType: "supplier",
        entityId: id,
        before: existing,
        after: supplier,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return ok(reply, presentSupplier(supplier));
    },
  );

  app.delete(
    "/suppliers/:id",
    { schema: { tags: ["suppliers"], summary: "Deactivate a supplier" } },
    async (request, reply) => {
      const auth = requirePermission(request, "suppliers.manage");
      const { id } = parse(idParamSchema, request.params);
      const existing = await prisma.supplier.findUnique({ where: { id } });
      if (!existing) throw errors.notFound("Supplier");
      await prisma.supplier.update({ where: { id }, data: { isActive: false } });
      await writeAudit({
        userId: auth.user.id,
        action: "SUPPLIER_DEACTIVATED",
        module: "suppliers",
        entityType: "supplier",
        entityId: id,
        before: existing,
        after: { isActive: false },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return ok(reply, { deactivated: true, id });
    },
  );

  app.get(
    "/suppliers/:id/history",
    { schema: { tags: ["suppliers"], summary: "Purchase, return and invoice history" } },
    async (request, reply) => {
      requirePermission(request, "suppliers.view");
      const { id } = parse(idParamSchema, request.params);
      const supplier = await prisma.supplier.findUnique({ where: { id } });
      if (!supplier) throw errors.notFound("Supplier");
      const [orders, returns, invoices, batches] = await Promise.all([
        prisma.purchaseOrder.findMany({
          where: { supplierId: id },
          include: {
            supplier: true,
            items: { include: { medicine: { include: { category: true } } } },
          },
          orderBy: { createdAt: "desc" },
          take: 50,
        }),
        prisma.supplierReturn.findMany({
          where: { supplierId: id },
          include: {
            supplier: true,
            items: { include: { medicine: true, batch: true } },
            debitNote: true,
          },
          orderBy: { createdAt: "desc" },
          take: 50,
        }),
        prisma.supplierInvoice.findMany({
          where: { supplierId: id },
          orderBy: { createdAt: "desc" },
          take: 50,
        }),
        prisma.medicineBatch.findMany({
          where: { supplierId: id },
          include: { medicine: true, supplier: true },
          orderBy: { createdAt: "desc" },
          take: 100,
        }),
      ]);
      return ok(reply, {
        supplier: presentSupplier(supplier),
        purchaseOrders: orders.map((order) => presentPurchaseOrder(order)),
        returns: returns.map((record) => ({
          id: record.id,
          returnNumber: record.returnNumber,
          status: record.status,
          totalAmount: Number(record.totalAmount),
          debitNoteNumber: record.debitNote?.debitNoteNumber ?? null,
          createdAt: record.createdAt.toISOString(),
          items: record.items.map((item) => ({
            medicineName: item.medicine.name,
            batchNumber: item.batch.batchNumber,
            quantity: item.quantity,
            totalAmount: Number(item.totalAmount),
          })),
        })),
        invoices: invoices.map((invoice) => ({
          id: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          status: invoice.status,
          totalAmount: invoice.totalAmount ? Number(invoice.totalAmount) : null,
          createdAt: invoice.createdAt.toISOString(),
        })),
        batches: batches.map((batch) => ({
          id: batch.id,
          medicineName: batch.medicine.name,
          batchNumber: batch.batchNumber,
          expiryDate: batch.expiryDate.toISOString().slice(0, 10),
          currentQty: batch.currentQty,
          status: batch.status,
          purchasePrice: Number(batch.purchasePrice),
        })),
      });
    },
  );
}
