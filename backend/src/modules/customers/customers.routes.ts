import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requirePermission } from "../../auth/session.js";
import { writeAudit } from "../../lib/audit.js";
import { errors } from "../../lib/errors.js";
import { created, ok, okPage, parse } from "../../lib/http.js";
import { paginationArgs, paginationSchema, pageMeta, idParamSchema } from "../../lib/pagination.js";
import { prisma } from "../../lib/prisma.js";
import { presentCustomer, presentSale } from "../../presenters/index.js";
import { clientIp } from "../../plugins/auth-types.js";

const optionalText = (max = 300) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().trim().max(max).optional(),
  );

const customerBody = z.object({
  name: z.string().trim().min(2).max(200),
  phone: optionalText(40),
  email: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().email().max(320).optional(),
  ),
  address: optionalText(400),
  isWalkIn: z.boolean().optional(),
});

export async function customerRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/customers",
    { schema: { tags: ["customers"], summary: "List / search customers" } },
    async (request, reply) => {
      requirePermission(request, "customers.view");
      const query = parse(paginationSchema, request.query);
      const search = query.search?.trim();
      const where = search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" as const } },
              { phone: { contains: search, mode: "insensitive" as const } },
              { email: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {};
      const [total, customers, spend] = await Promise.all([
        prisma.customer.count({ where }),
        prisma.customer.findMany({
          where,
          orderBy: { name: "asc" },
          ...paginationArgs(query),
          include: { _count: { select: { sales: true } } },
        }),
        prisma.sale.groupBy({
          by: ["customerId"],
          where: { status: { in: ["COMPLETED", "PARTIALLY_RETURNED"] } },
          _sum: { grandTotal: true },
          _max: { createdAt: true },
        }),
      ]);
      const totals = new Map(
        spend.map((row) => [
          row.customerId ?? "",
          { amount: Number(row._sum.grandTotal?.toString() ?? 0), last: row._max.createdAt },
        ]),
      );
      return okPage(
        reply,
        customers.map((customer) => {
          const aggregate = totals.get(customer.id);
          return presentCustomer({
            ...customer,
            totalPurchases: aggregate?.amount ?? 0,
            sales: aggregate?.last ? [{ grandTotal: 0, createdAt: aggregate.last }] : [],
          });
        }),
        pageMeta(query, total),
      );
    },
  );

  app.post(
    "/customers",
    { schema: { tags: ["customers"], summary: "Create a customer" } },
    async (request, reply) => {
      const auth = requirePermission(request, "customers.manage");
      const body = parse(customerBody, request.body);
      const customer = await prisma.customer.create({
        data: {
          name: body.name,
          phone: body.phone ?? null,
          email: body.email ?? null,
          address: body.address ?? null,
          isWalkIn: body.isWalkIn ?? false,
        },
        include: { _count: { select: { sales: true } } },
      });
      await writeAudit({
        userId: auth.user.id,
        action: "CUSTOMER_CREATED",
        module: "customers",
        entityType: "customer",
        entityId: customer.id,
        after: { name: customer.name },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return created(reply, presentCustomer(customer));
    },
  );

  app.get(
    "/customers/:id",
    { schema: { tags: ["customers"], summary: "Get a customer" } },
    async (request, reply) => {
      requirePermission(request, "customers.view");
      const { id } = parse(idParamSchema, request.params);
      const customer = await prisma.customer.findUnique({
        where: { id },
        include: {
          _count: { select: { sales: true } },
          sales: { orderBy: { createdAt: "desc" }, take: 1 },
        },
      });
      if (!customer) throw errors.notFound("Customer");
      const spend = await prisma.sale.aggregate({
        where: { customerId: id, status: { in: ["COMPLETED", "PARTIALLY_RETURNED"] } },
        _sum: { grandTotal: true },
      });
      return ok(
        reply,
        presentCustomer({
          ...customer,
          totalPurchases: Number(spend._sum.grandTotal?.toString() ?? 0),
        }),
      );
    },
  );

  app.patch(
    "/customers/:id",
    { schema: { tags: ["customers"], summary: "Update a customer" } },
    async (request, reply) => {
      const auth = requirePermission(request, "customers.manage");
      const { id } = parse(idParamSchema, request.params);
      const body = parse(customerBody.partial(), request.body);
      const existing = await prisma.customer.findUnique({ where: { id } });
      if (!existing) throw errors.notFound("Customer");
      const customer = await prisma.customer.update({
        where: { id },
        data: {
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.phone !== undefined ? { phone: body.phone ?? null } : {}),
          ...(body.email !== undefined ? { email: body.email ?? null } : {}),
          ...(body.address !== undefined ? { address: body.address ?? null } : {}),
          ...(body.isWalkIn !== undefined ? { isWalkIn: body.isWalkIn } : {}),
        },
        include: { _count: { select: { sales: true } } },
      });
      await writeAudit({
        userId: auth.user.id,
        action: "CUSTOMER_UPDATED",
        module: "customers",
        entityType: "customer",
        entityId: id,
        before: existing,
        after: customer,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return ok(reply, presentCustomer(customer));
    },
  );

  app.get(
    "/customers/:id/sales",
    { schema: { tags: ["customers"], summary: "Sales for a customer" } },
    async (request, reply) => {
      requirePermission(request, "sales.view");
      const { id } = parse(idParamSchema, request.params);
      const query = parse(paginationSchema, request.query);
      const where = { customerId: id };
      const [total, sales] = await Promise.all([
        prisma.sale.count({ where }),
        prisma.sale.findMany({
          where,
          include: {
            customer: true,
            cashier: { select: { name: true } },
            items: { include: { medicine: true, allocations: { include: { batch: true } } } },
            payments: true,
          },
          orderBy: { createdAt: "desc" },
          ...paginationArgs(query),
        }),
      ]);
      return okPage(reply, sales.map(presentSale), pageMeta(query, total));
    },
  );
}
