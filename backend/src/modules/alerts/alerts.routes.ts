import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requirePermission } from "../../auth/session.js";
import { writeAudit } from "../../lib/audit.js";
import { errors } from "../../lib/errors.js";
import { created, ok, okPage, parse } from "../../lib/http.js";
import { money } from "../../lib/money.js";
import { paginationArgs, paginationSchema, pageMeta, idParamSchema } from "../../lib/pagination.js";
import { prisma } from "../../lib/prisma.js";
import { presentAlert, presentPurchaseOrder } from "../../presenters/index.js";
import { evaluateAlerts } from "../../services/alerts.service.js";
import { getOperationalContext, nextDocumentNumber } from "../../services/settings.service.js";
import { clientIp } from "../../plugins/auth-types.js";

const ALERT_TYPES = [
  "EXPIRED",
  "EXPIRING_SOON",
  "LOW_STOCK",
  "STOCK_DISCREPANCY",
  "PROCESSING_FAILURE",
] as const;

export async function alertRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/alerts",
    { schema: { tags: ["alerts"], summary: "List alerts" } },
    async (request, reply) => {
      requirePermission(request, "alerts.view");
      const query = parse(
        paginationSchema.extend({
          type: z.enum(["all", ...ALERT_TYPES]).default("all"),
          status: z.enum(["all", "OPEN", "ACKNOWLEDGED", "RESOLVED"]).default("OPEN"),
        }),
        request.query,
      );
      const search = query.search?.trim();
      const where = {
        ...(query.type !== "all" ? { type: query.type as never } : {}),
        ...(query.status !== "all" ? { status: query.status as never } : {}),
        ...(search
          ? {
              OR: [
                { title: { contains: search, mode: "insensitive" as const } },
                { message: { contains: search, mode: "insensitive" as const } },
                { medicine: { name: { contains: search, mode: "insensitive" as const } } },
              ],
            }
          : {}),
      };
      const [total, alerts] = await Promise.all([
        prisma.alert.count({ where }),
        prisma.alert.findMany({
          where,
          include: { medicine: { include: { category: true } }, batch: true },
          orderBy: [{ severity: "asc" }, { createdAt: "desc" }],
          ...paginationArgs(query),
        }),
      ]);
      return okPage(reply, alerts.map(presentAlert), pageMeta(query, total));
    },
  );

  app.get(
    "/alerts/summary",
    { schema: { tags: ["alerts"], summary: "Alert counts by type" } },
    async (request, reply) => {
      requirePermission(request, "alerts.view");
      const counts = await prisma.alert.groupBy({
        by: ["type", "status"],
        _count: { _all: true },
      });
      const summary: Record<string, number> = {
        expired: 0,
        expiring: 0,
        lowStock: 0,
        acknowledged: 0,
        resolved: 0,
        total: 0,
      };
      for (const row of counts) {
        if (row.status === "RESOLVED") {
          summary.resolved = (summary.resolved ?? 0) + row._count._all;
          continue;
        }
        if (row.status === "ACKNOWLEDGED") {
          summary.acknowledged = (summary.acknowledged ?? 0) + row._count._all;
        }
        if (row.type === "EXPIRED") summary.expired = (summary.expired ?? 0) + row._count._all;
        if (row.type === "EXPIRING_SOON")
          summary.expiring = (summary.expiring ?? 0) + row._count._all;
        if (row.type === "LOW_STOCK")
          summary.lowStock = (summary.lowStock ?? 0) + row._count._all;
        summary.total = (summary.total ?? 0) + row._count._all;
      }
      return ok(reply, summary);
    },
  );

  app.get(
    "/alerts/preferences",
    { schema: { tags: ["alerts"], summary: "Current user alert preferences" } },
    async (request, reply) => {
      if (!request.auth) throw errors.unauthenticated();
      const preferences = await prisma.alertPreference.findMany({
        where: { userId: request.auth.user.id },
      });
      return ok(
        reply,
        ALERT_TYPES.map((type) => ({
          type,
          enabled: preferences.find((preference) => preference.type === type)?.enabled ?? true,
        })),
      );
    },
  );

  app.patch(
    "/alerts/preferences",
    { schema: { tags: ["alerts"], summary: "Update current user alert preferences" } },
    async (request, reply) => {
      if (!request.auth) throw errors.unauthenticated();
      const body = parse(
        z.object({
          preferences: z
            .array(z.object({ type: z.enum(ALERT_TYPES), enabled: z.boolean() }))
            .min(1),
        }),
        request.body,
      );
      const userId = request.auth.user.id;
      await prisma.$transaction(
        body.preferences.map((preference) =>
          prisma.alertPreference.upsert({
            where: { userId_type: { userId, type: preference.type } },
            update: { enabled: preference.enabled },
            create: { userId, type: preference.type, enabled: preference.enabled },
          }),
        ),
      );
      const preferences = await prisma.alertPreference.findMany({ where: { userId } });
      return ok(
        reply,
        ALERT_TYPES.map((type) => ({
          type,
          enabled: preferences.find((preference) => preference.type === type)?.enabled ?? true,
        })),
      );
    },
  );

  app.post(
    "/alerts/evaluate",
    { schema: { tags: ["alerts"], summary: "Run the alert evaluation engine" } },
    async (request, reply) => {
      const auth = requirePermission(request, "alerts.manage");
      const result = await evaluateAlerts(auth.user.id);
      await writeAudit({
        userId: auth.user.id,
        action: "ALERTS_EVALUATED",
        module: "alerts",
        after: result,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return ok(reply, result);
    },
  );

  app.patch(
    "/alerts/:id/acknowledge",
    { schema: { tags: ["alerts"], summary: "Acknowledge an alert" } },
    async (request, reply) => {
      const auth = requirePermission(request, "alerts.manage");
      const { id } = parse(idParamSchema, request.params);
      const existing = await prisma.alert.findUnique({ where: { id } });
      if (!existing) throw errors.notFound("Alert");
      if (existing.status === "RESOLVED") {
        throw errors.invalidState("A resolved alert cannot be acknowledged");
      }
      const alert = await prisma.alert.update({
        where: { id },
        data: {
          status: "ACKNOWLEDGED",
          acknowledgedById: auth.user.id,
          acknowledgedAt: new Date(),
        },
        include: { medicine: { include: { category: true } }, batch: true },
      });
      await prisma.alertEvent.create({
        data: { alertId: id, action: "ACKNOWLEDGED", userId: auth.user.id },
      });
      await writeAudit({
        userId: auth.user.id,
        action: "ALERT_ACKNOWLEDGED",
        module: "alerts",
        entityType: "alert",
        entityId: id,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return ok(reply, presentAlert(alert));
    },
  );

  app.patch(
    "/alerts/:id/resolve",
    { schema: { tags: ["alerts"], summary: "Resolve an alert" } },
    async (request, reply) => {
      const auth = requirePermission(request, "alerts.manage");
      const { id } = parse(idParamSchema, request.params);
      const existing = await prisma.alert.findUnique({ where: { id } });
      if (!existing) throw errors.notFound("Alert");
      const alert = await prisma.alert.update({
        where: { id },
        data: { status: "RESOLVED", resolvedAt: new Date() },
        include: { medicine: { include: { category: true } }, batch: true },
      });
      await prisma.alertEvent.create({
        data: { alertId: id, action: "RESOLVED", userId: auth.user.id },
      });
      await writeAudit({
        userId: auth.user.id,
        action: "ALERT_RESOLVED",
        module: "alerts",
        entityType: "alert",
        entityId: id,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return ok(reply, presentAlert(alert));
    },
  );

  app.post(
    "/alerts/:id/create-purchase-order",
    {
      schema: {
        tags: ["alerts"],
        summary: "Create a draft purchase order from a low-stock alert",
      },
    },
    async (request, reply) => {
      const auth = requirePermission(request, "alerts.manage");
      const { id } = parse(idParamSchema, request.params);
      const body = parse(
        z.object({
          quantity: z.coerce.number().int().positive().max(1_000_000).optional(),
          supplierId: z.string().uuid().optional(),
        }),
        request.body ?? {},
      );
      const alert = await prisma.alert.findUnique({ where: { id } });
      if (!alert) throw errors.notFound("Alert");
      if (alert.type !== "LOW_STOCK" || !alert.medicineId) {
        throw errors.invalidState("Purchase orders can only be created from low-stock alerts");
      }
      const medicine = await prisma.medicine.findUnique({ where: { id: alert.medicineId } });
      if (!medicine || !medicine.isActive) {
        throw errors.validation("The medicine on this alert is no longer active");
      }
      const metadata = (alert.metadata ?? {}) as { suggestedReorderQty?: number };
      const quantity = body.quantity ?? metadata.suggestedReorderQty ?? 50;

      const supplier = body.supplierId
        ? await prisma.supplier.findUnique({ where: { id: body.supplierId } })
        : (await prisma.medicineBatch.findFirst({
            where: { medicineId: medicine.id, supplierId: { not: null } },
            orderBy: { createdAt: "desc" },
            include: { supplier: true },
          }))?.supplier ??
          (await prisma.supplier.findFirst({ where: { isActive: true }, orderBy: { name: "asc" } }));
      if (!supplier || !supplier.isActive) {
        throw errors.validation("No active supplier is available for this medicine");
      }

      const draftWithMedicine = await prisma.purchaseOrder.findFirst({
        where: {
          supplierId: supplier.id,
          status: "DRAFT",
          items: { some: { medicineId: medicine.id } },
        },
      });
      if (draftWithMedicine) {
        throw errors.conflict(
          `Draft purchase order ${draftWithMedicine.poNumber} already contains ${medicine.name}. Update that order instead of creating a duplicate.`,
        );
      }

      const latestBatch = await prisma.medicineBatch.findFirst({
        where: { medicineId: medicine.id },
        orderBy: { createdAt: "desc" },
      });
      const unitPrice = money(
        latestBatch?.purchasePrice?.toString() ?? medicine.defaultPurchasePrice.toString(),
      );
      const context = await getOperationalContext();

      const order = await prisma.$transaction(async (tx) => {
        const poNumber = await nextDocumentNumber(tx, "PO", context.timeZone);
        return tx.purchaseOrder.create({
          data: {
            poNumber,
            supplierId: supplier.id,
            status: "DRAFT",
            totalAmount: money(unitPrice.mul(quantity)),
            notes: `Auto-generated from low-stock alert for ${medicine.name}`,
            createdById: auth.user.id,
            items: {
              create: {
                medicineId: medicine.id,
                orderedQty: quantity,
                unitPrice,
                lineTotal: money(unitPrice.mul(quantity)),
              },
            },
          },
          include: {
            supplier: true,
            createdBy: { select: { name: true } },
            items: { include: { medicine: { include: { category: true } } } },
            receipts: { select: { id: true, receiptNumber: true, receivedAt: true } },
          },
        });
      });

      await prisma.alertEvent.create({
        data: {
          alertId: id,
          action: "PURCHASE_ORDER_CREATED",
          userId: auth.user.id,
          detail: order.poNumber,
        },
      });
      await writeAudit({
        userId: auth.user.id,
        action: "ALERT_PURCHASE_ORDER_CREATED",
        module: "alerts",
        entityType: "purchase_order",
        entityId: order.id,
        after: { poNumber: order.poNumber, quantity },
        ip: clientIp(request),
        correlationId: request.correlationId,
      });

      return created(reply, presentPurchaseOrder(order));
    },
  );
}
