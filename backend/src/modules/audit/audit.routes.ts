import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requirePermission } from "../../auth/session.js";
import { errors } from "../../lib/errors.js";
import { ok, okPage, parse } from "../../lib/http.js";
import { idParamSchema, pageMeta, paginationArgs, paginationSchema } from "../../lib/pagination.js";
import { prisma } from "../../lib/prisma.js";

const auditQuery = paginationSchema.extend({
  module: z.string().trim().max(60).optional(),
  action: z.string().trim().max(120).optional(),
  entityType: z.string().trim().max(80).optional(),
  entityId: z.string().trim().max(120).optional(),
  userId: z.string().uuid().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

type AuditRecord = {
  id: string;
  action: string;
  module: string;
  entityType: string | null;
  entityId: string | null;
  before: unknown;
  after: unknown;
  ip: string | null;
  correlationId: string | null;
  createdAt: Date;
  user: { name: string; role: { key: string } } | null;
};

function auditStatus(action: string): "Success" | "Warning" | "Error" | "Info" {
  if (/FAILED|ERROR|DENIED|REJECTED/i.test(action)) return "Warning";
  if (/DELETED|REVERSED|CANCELLED/i.test(action)) return "Info";
  return "Success";
}

function summarize(value: unknown, maxLength = 220): string {
  if (value === null || value === undefined) return "";
  let text: string;
  if (typeof value === "string") {
    text = value;
  } else {
    try {
      text = JSON.stringify(value);
    } catch {
      text = String(value);
    }
  }
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

function presentAudit(record: AuditRecord) {
  return {
    id: record.id,
    activity: record.action.replaceAll("_", " "),
    action: record.action,
    user: record.user?.name ?? "System",
    role: record.user?.role.key === "ADMIN_PHARMACIST" ? "admin" : "cashier",
    module: record.module,
    timestamp: record.createdAt.toISOString(),
    referenceId: record.entityId ?? "",
    entityType: record.entityType ?? "",
    status: auditStatus(record.action),
    details: summarize(record.after ?? record.before),
    before: record.before,
    after: record.after,
    ip: record.ip,
    correlationId: record.correlationId,
  };
}

export async function auditRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/audit-logs",
    { schema: { tags: ["audit"], summary: "Read the immutable audit trail" } },
    async (request, reply) => {
      requirePermission(request, "audit.view");
      const query = parse(auditQuery, request.query);

      if (query.from && query.to && query.from.getTime() > query.to.getTime()) {
        throw errors.validation("`from` must be before `to`");
      }

      const where = {
        ...(query.module ? { module: { contains: query.module, mode: "insensitive" as const } } : {}),
        ...(query.action ? { action: { contains: query.action, mode: "insensitive" as const } } : {}),
        ...(query.entityType
          ? { entityType: { contains: query.entityType, mode: "insensitive" as const } }
          : {}),
        ...(query.entityId ? { entityId: { contains: query.entityId, mode: "insensitive" as const } } : {}),
        ...(query.userId ? { userId: query.userId } : {}),
        ...(query.from || query.to
          ? {
              createdAt: {
                ...(query.from ? { gte: query.from } : {}),
                ...(query.to ? { lte: query.to } : {}),
              },
            }
          : {}),
        ...(query.search
          ? {
              OR: [
                { action: { contains: query.search, mode: "insensitive" as const } },
                { module: { contains: query.search, mode: "insensitive" as const } },
                { entityId: { contains: query.search, mode: "insensitive" as const } },
                { entityType: { contains: query.search, mode: "insensitive" as const } },
                { user: { name: { contains: query.search, mode: "insensitive" as const } } },
              ],
            }
          : {}),
      };

      const [total, records] = await Promise.all([
        prisma.auditLog.count({ where }),
        prisma.auditLog.findMany({
          where,
          include: { user: { include: { role: true } } },
          orderBy: { createdAt: "desc" },
          ...paginationArgs(query),
        }),
      ]);

      return okPage(reply, records.map(presentAudit), pageMeta(query, total));
    },
  );

  app.get(
    "/audit-logs/:id",
    { schema: { tags: ["audit"], summary: "Read a single audit entry" } },
    async (request, reply) => {
      requirePermission(request, "audit.view");
      const { id } = parse(idParamSchema, request.params);
      const record = await prisma.auditLog.findUnique({
        where: { id },
        include: { user: { include: { role: true } } },
      });
      if (!record) throw errors.notFound("Audit entry");
      return ok(reply, presentAudit(record));
    },
  );

  app.get(
    "/audit-logs/modules",
    { schema: { tags: ["audit"], summary: "Distinct modules present in the audit trail" } },
    async (request, reply) => {
      requirePermission(request, "audit.view");
      const rows = await prisma.auditLog.groupBy({
        by: ["module"],
        _count: { _all: true },
        orderBy: { module: "asc" },
      });
      return ok(
        reply,
        rows.map((row) => ({ module: row.module, count: row._count._all })),
      );
    },
  );
}
