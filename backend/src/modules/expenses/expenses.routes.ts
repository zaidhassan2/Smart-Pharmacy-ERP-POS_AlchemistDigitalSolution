import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requirePermission } from "../../auth/session.js";
import { writeAudit } from "../../lib/audit.js";
import { isDateOnlyString, parseDateOnly } from "../../lib/dates.js";
import { errors } from "../../lib/errors.js";
import { created, ok, okPage, parse } from "../../lib/http.js";
import { paginationArgs, paginationSchema, pageMeta, idParamSchema } from "../../lib/pagination.js";
import { prisma } from "../../lib/prisma.js";
import { clientIp } from "../../plugins/auth-types.js";

const dateOnly = z
  .string()
  .refine((value) => isDateOnlyString(value), "Expected a date in YYYY-MM-DD format")
  .transform((value) => parseDateOnly(value));

const PAYMENT_METHODS = ["CASH", "CARD", "BANK_TRANSFER", "OTHER"] as const;

const categoryBody = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(300).optional(),
  isActive: z.boolean().optional(),
});

const expenseBody = z.object({
  categoryId: z.string().uuid(),
  amount: z.coerce.number().positive().max(100_000_000),
  expenseDate: dateOnly,
  description: z.string().trim().min(3).max(500),
  paymentMethod: z.enum(PAYMENT_METHODS).default("CASH"),
  reference: z
    .preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
      z.string().trim().max(120).optional(),
    ),
});

const expenseQuery = paginationSchema.extend({
  categoryId: z.string().uuid().optional(),
  from: dateOnly.optional(),
  to: dateOnly.optional(),
});

function presentCategory(category: {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  _count?: { expenses: number };
}) {
  return {
    id: category.id,
    name: category.name,
    description: category.description ?? "",
    isActive: category.isActive,
    expenseCount: category._count?.expenses ?? 0,
  };
}

function presentExpense(
  expense: {
    id: string;
    amount: { toString(): string };
    expenseDate: Date;
    description: string;
    paymentMethod: string;
    reference: string | null;
    createdAt: Date;
    category: { id: string; name: string };
    createdBy: { id: string; name: string };
  },
) {
  return {
    id: expense.id,
    categoryId: expense.category.id,
    categoryName: expense.category.name,
    amount: Math.round(Number(expense.amount.toString()) * 100) / 100,
    expenseDate: expense.expenseDate.toISOString().slice(0, 10),
    description: expense.description,
    paymentMethod: expense.paymentMethod,
    reference: expense.reference ?? "",
    createdBy: expense.createdBy.name,
    createdAt: expense.createdAt.toISOString(),
  };
}

export async function expenseRoutes(app: FastifyInstance): Promise<void> {
  // ---- Categories -------------------------------------------------------

  app.get(
    "/expenses/categories",
    { schema: { tags: ["expenses"], summary: "List expense categories" } },
    async (request, reply) => {
      requirePermission(request, "expenses.view");
      const categories = await prisma.expenseCategory.findMany({
        orderBy: { name: "asc" },
        include: { _count: { select: { expenses: true } } },
      });
      return ok(reply, categories.map(presentCategory));
    },
  );

  app.post(
    "/expenses/categories",
    { schema: { tags: ["expenses"], summary: "Create an expense category" } },
    async (request, reply) => {
      const auth = requirePermission(request, "expenses.manage");
      const body = parse(categoryBody, request.body);
      const duplicate = await prisma.expenseCategory.findFirst({
        where: { name: { equals: body.name, mode: "insensitive" } },
      });
      if (duplicate) throw errors.duplicate("An expense category with this name already exists");
      const category = await prisma.expenseCategory.create({
        data: {
          name: body.name,
          description: body.description ?? null,
          isActive: body.isActive ?? true,
        },
        include: { _count: { select: { expenses: true } } },
      });
      await writeAudit({
        userId: auth.user.id,
        action: "EXPENSE_CATEGORY_CREATED",
        module: "expenses",
        entityType: "expense_category",
        entityId: category.id,
        after: { name: category.name },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return created(reply, presentCategory(category));
    },
  );

  app.patch(
    "/expenses/categories/:id",
    { schema: { tags: ["expenses"], summary: "Update an expense category" } },
    async (request, reply) => {
      const auth = requirePermission(request, "expenses.manage");
      const { id } = parse(idParamSchema, request.params);
      const body = parse(categoryBody.partial(), request.body);
      const existing = await prisma.expenseCategory.findUnique({ where: { id } });
      if (!existing) throw errors.notFound("Expense category");
      if (body.name) {
        const duplicate = await prisma.expenseCategory.findFirst({
          where: { name: { equals: body.name, mode: "insensitive" }, id: { not: id } },
        });
        if (duplicate) throw errors.duplicate("An expense category with this name already exists");
      }
      const category = await prisma.expenseCategory.update({
        where: { id },
        data: {
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.description !== undefined ? { description: body.description ?? null } : {}),
          ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        },
        include: { _count: { select: { expenses: true } } },
      });
      await writeAudit({
        userId: auth.user.id,
        action: "EXPENSE_CATEGORY_UPDATED",
        module: "expenses",
        entityType: "expense_category",
        entityId: id,
        before: existing,
        after: category,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return ok(reply, presentCategory(category));
    },
  );

  // ---- Expense records ---------------------------------------------------

  app.get(
    "/expenses",
    { schema: { tags: ["expenses"], summary: "List expenses with filters and total" } },
    async (request, reply) => {
      requirePermission(request, "expenses.view");
      const query = parse(expenseQuery, request.query);
      if (query.from && query.to && query.from.getTime() > query.to.getTime()) {
        throw errors.validation("The start date must be on or before the end date");
      }
      const where = {
        ...(query.categoryId ? { categoryId: query.categoryId } : {}),
        ...(query.from || query.to
          ? {
              expenseDate: {
                ...(query.from ? { gte: query.from } : {}),
                ...(query.to ? { lte: query.to } : {}),
              },
            }
          : {}),
        ...(query.search?.trim()
          ? {
              OR: [
                { description: { contains: query.search.trim(), mode: "insensitive" as const } },
                { reference: { contains: query.search.trim(), mode: "insensitive" as const } },
                { category: { name: { contains: query.search.trim(), mode: "insensitive" as const } } },
                { createdBy: { name: { contains: query.search.trim(), mode: "insensitive" as const } } },
              ],
            }
          : {}),
      };
      const [total, expenses, aggregate] = await Promise.all([
        prisma.expense.count({ where }),
        prisma.expense.findMany({
          where,
          include: { category: true, createdBy: { select: { id: true, name: true } } },
          orderBy: { expenseDate: "desc" },
          ...paginationArgs(query),
        }),
        prisma.expense.aggregate({ where, _sum: { amount: true } }),
      ]);
      return reply.status(200).send({
        success: true,
        data: expenses.map(presentExpense),
        meta: {
          ...pageMeta(query, total),
          totalAmount: Math.round(Number(aggregate._sum.amount?.toString() ?? 0) * 100) / 100,
        },
      });
    },
  );

  app.post(
    "/expenses",
    { schema: { tags: ["expenses"], summary: "Record an operating expense" } },
    async (request, reply) => {
      const auth = requirePermission(request, "expenses.manage");
      const body = parse(expenseBody, request.body);
      const category = await prisma.expenseCategory.findUnique({
        where: { id: body.categoryId },
      });
      if (!category) throw errors.notFound("Expense category");
      if (!category.isActive) {
        throw errors.validation("Cannot record an expense against an archived category");
      }
      const expense = await prisma.expense.create({
        data: {
          categoryId: body.categoryId,
          amount: body.amount,
          expenseDate: body.expenseDate,
          description: body.description,
          paymentMethod: body.paymentMethod,
          reference: body.reference ?? null,
          createdById: auth.user.id,
        },
        include: { category: true, createdBy: { select: { id: true, name: true } } },
      });
      await writeAudit({
        userId: auth.user.id,
        action: "EXPENSE_RECORDED",
        module: "expenses",
        entityType: "expense",
        entityId: expense.id,
        after: {
          category: category.name,
          amount: Number(expense.amount),
          expenseDate: body.expenseDate.toISOString().slice(0, 10),
        },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return created(reply, presentExpense(expense));
    },
  );

  app.patch(
    "/expenses/:id",
    { schema: { tags: ["expenses"], summary: "Update an expense record" } },
    async (request, reply) => {
      const auth = requirePermission(request, "expenses.manage");
      const { id } = parse(idParamSchema, request.params);
      const body = parse(expenseBody.partial(), request.body);
      const existing = await prisma.expense.findUnique({ where: { id } });
      if (!existing) throw errors.notFound("Expense");
      if (body.categoryId) {
        const category = await prisma.expenseCategory.findUnique({
          where: { id: body.categoryId },
        });
        if (!category) throw errors.notFound("Expense category");
        if (!category.isActive) {
          throw errors.validation("Cannot assign an archived expense category");
        }
      }
      const expense = await prisma.expense.update({
        where: { id },
        data: {
          ...(body.categoryId !== undefined ? { categoryId: body.categoryId } : {}),
          ...(body.amount !== undefined ? { amount: body.amount } : {}),
          ...(body.expenseDate !== undefined ? { expenseDate: body.expenseDate } : {}),
          ...(body.description !== undefined ? { description: body.description } : {}),
          ...(body.paymentMethod !== undefined ? { paymentMethod: body.paymentMethod } : {}),
          ...(body.reference !== undefined ? { reference: body.reference ?? null } : {}),
        },
        include: { category: true, createdBy: { select: { id: true, name: true } } },
      });
      await writeAudit({
        userId: auth.user.id,
        action: "EXPENSE_UPDATED",
        module: "expenses",
        entityType: "expense",
        entityId: id,
        before: existing,
        after: expense,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return ok(reply, presentExpense(expense));
    },
  );

  app.delete(
    "/expenses/:id",
    { schema: { tags: ["expenses"], summary: "Delete an expense record" } },
    async (request, reply) => {
      const auth = requirePermission(request, "expenses.manage");
      const { id } = parse(idParamSchema, request.params);
      const existing = await prisma.expense.findUnique({ where: { id } });
      if (!existing) throw errors.notFound("Expense");
      await prisma.expense.delete({ where: { id } });
      await writeAudit({
        userId: auth.user.id,
        action: "EXPENSE_DELETED",
        module: "expenses",
        entityType: "expense",
        entityId: id,
        before: existing,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return ok(reply, { deleted: true, id });
    },
  );

  app.get(
    "/expenses/summary",
    { schema: { tags: ["expenses"], summary: "Operating expense totals by category" } },
    async (request, reply) => {
      requirePermission(request, "expenses.view");
      const query = parse(
        z.object({
          from: dateOnly.optional(),
          to: dateOnly.optional(),
        }),
        request.query,
      );
      if (query.from && query.to && query.from.getTime() > query.to.getTime()) {
        throw errors.validation("The start date must be on or before the end date");
      }
      const where = {
        ...(query.from || query.to
          ? {
              expenseDate: {
                ...(query.from ? { gte: query.from } : {}),
                ...(query.to ? { lte: query.to } : {}),
              },
            }
          : {}),
      };
      const [byCategory, total] = await Promise.all([
        prisma.expense.groupBy({
          by: ["categoryId"],
          where,
          _sum: { amount: true },
          _count: { _all: true },
        }),
        prisma.expense.aggregate({ where, _sum: { amount: true } }),
      ]);
      const categories = await prisma.expenseCategory.findMany({
        where: { id: { in: byCategory.map((row) => row.categoryId) } },
      });
      const nameById = new Map(categories.map((category) => [category.id, category.name]));
      return ok(reply, {
        total: Math.round(Number(total._sum.amount?.toString() ?? 0) * 100) / 100,
        byCategory: byCategory.map((row) => ({
          categoryId: row.categoryId,
          categoryName: nameById.get(row.categoryId) ?? "Uncategorised",
          amount: Math.round(Number(row._sum.amount?.toString() ?? 0) * 100) / 100,
          count: row._count._all,
        })),
      });
    },
  );
}
