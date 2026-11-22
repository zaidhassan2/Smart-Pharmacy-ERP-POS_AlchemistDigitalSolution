import type { FastifyInstance } from "fastify";
import { requirePermission } from "../../auth/session.js";
import { ok } from "../../lib/http.js";
import { zonedDayRange, zonedMonthRange } from "../../lib/dates.js";
import { prisma } from "../../lib/prisma.js";
import { presentSale } from "../../presenters/index.js";
import {
  expiringCount,
  inventorySummary,
  lowStockCount,
  paymentBreakdown,
  salesByCategory,
  salesSummary,
  salesTrend,
  topMedicines,
} from "../../services/analytics.service.js";
import { getOperationalContext } from "../../services/settings.service.js";

export async function dashboardRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/dashboard/overview",
    { schema: { tags: ["dashboard"], summary: "Executive dashboard aggregates" } },
    async (request, reply) => {
      requirePermission(request, "dashboard.view");
      const context = await getOperationalContext();
      const day = zonedDayRange(context.timeZone);
      const month = zonedMonthRange(context.timeZone);

      const [
        todaySales,
        monthSales,
        inventory,
        totalMedicines,
        pendingPurchaseOrders,
        lowStock,
        expiring,
        trend,
        categoryMix,
        top,
        recentSales,
        recentMovements,
        openAlerts,
      ] = await Promise.all([
        salesSummary(day.start, day.end),
        salesSummary(month.start, month.end),
        inventorySummary(context.today),
        prisma.medicine.count({ where: { isActive: true } }),
        prisma.purchaseOrder.count({
          where: { status: { in: ["ORDERED", "PARTIALLY_RECEIVED"] } },
        }),
        lowStockCount(context.today, context.lowStockThreshold),
        expiringCount(context.today, context.expiryLeadDays),
        salesTrend(6, context.timeZone),
        salesByCategory(month.start, month.end),
        topMedicines(month.start, month.end, 5),
        prisma.sale.findMany({
          take: 6,
          orderBy: { createdAt: "desc" },
          include: {
            customer: true,
            cashier: { select: { name: true } },
            items: { include: { medicine: true, allocations: { include: { batch: true } } } },
            payments: true,
          },
        }),
        prisma.stockMovement.findMany({
          take: 8,
          orderBy: { createdAt: "desc" },
          include: { medicine: { select: { name: true } }, batch: { select: { batchNumber: true } } },
        }),
        prisma.alert.count({ where: { status: { in: ["OPEN", "ACKNOWLEDGED"] } } }),
      ]);

      return ok(reply, {
        currency: context.currency,
        timezone: context.timeZone,
        today: todaySales,
        month: monthSales,
        inventory,
        counts: {
          totalMedicines,
          pendingPurchaseOrders,
          lowStock,
          expiring,
          expiredBatches: inventory.expiredBatchCount,
          openAlerts,
        },
        salesTrend: trend,
        salesByCategory: categoryMix,
        topMedicines: top,
        recentSales: recentSales.map(presentSale),
        recentMovements: recentMovements.map((movement) => ({
          id: movement.id,
          medicineName: movement.medicine.name,
          batchNumber: movement.batch?.batchNumber ?? null,
          type: movement.type,
          quantityChange: movement.quantityChange,
          previousQty: movement.previousQty,
          newQty: movement.newQty,
          createdAt: movement.createdAt.toISOString(),
          referenceType: movement.referenceType,
          referenceId: movement.referenceId,
        })),
      });
    },
  );

  app.get(
    "/dashboard/sales",
    { schema: { tags: ["dashboard"], summary: "Sales dashboard aggregates" } },
    async (request, reply) => {
      requirePermission(request, "dashboard.view");
      const context = await getOperationalContext();
      const day = zonedDayRange(context.timeZone);
      const month = zonedMonthRange(context.timeZone);
      const [today, monthSummary, payments, categories, top] = await Promise.all([
        salesSummary(day.start, day.end),
        salesSummary(month.start, month.end),
        paymentBreakdown(month.start, month.end),
        salesByCategory(month.start, month.end),
        topMedicines(month.start, month.end, 10),
      ]);
      return ok(reply, {
        currency: context.currency,
        today,
        month: monthSummary,
        payments,
        categories,
        topMedicines: top,
        trend: await salesTrend(6, context.timeZone),
      });
    },
  );

  app.get(
    "/dashboard/inventory",
    { schema: { tags: ["dashboard"], summary: "Inventory dashboard aggregates" } },
    async (request, reply) => {
      requirePermission(request, "inventory.view");
      const context = await getOperationalContext();
      const [inventory, lowStock, expiring] = await Promise.all([
        inventorySummary(context.today),
        lowStockCount(context.today, context.lowStockThreshold),
        expiringCount(context.today, context.expiryLeadDays),
      ]);
      const categoryValuation = await prisma.$queryRaw<
        Array<{ category: string; quantity: number; cost: string }>
      >`
        SELECT c.name AS category, COALESCE(SUM(b.current_qty), 0)::int AS quantity,
               COALESCE(SUM(b.current_qty * b.purchase_price), 0)::text AS cost
        FROM categories c
        LEFT JOIN medicines m ON m.category_id = c.id AND m.is_active = true
        LEFT JOIN medicine_batches b ON b.medicine_id = m.id
          AND b.status = 'ACTIVE' AND b.current_qty > 0 AND b.expiry_date > ${context.today}::date
        GROUP BY c.name ORDER BY cost DESC
      `;
      return ok(reply, {
        currency: context.currency,
        inventory,
        lowStockCount: lowStock,
        expiringCount: expiring,
        categoryValuation: categoryValuation.map((row) => ({
          category: row.category,
          quantity: row.quantity,
          costValue: Number(row.cost),
        })),
      });
    },
  );

  app.get(
    "/dashboard/recent-activity",
    { schema: { tags: ["dashboard"], summary: "Recent audit and stock activity" } },
    async (request, reply) => {
      requirePermission(request, "dashboard.view");
      const [auditLogs, movements] = await Promise.all([
        prisma.auditLog.findMany({
          take: 15,
          orderBy: { createdAt: "desc" },
          include: { user: { select: { name: true } } },
        }),
        prisma.stockMovement.findMany({
          take: 15,
          orderBy: { createdAt: "desc" },
          include: { medicine: { select: { name: true } }, batch: { select: { batchNumber: true } } },
        }),
      ]);
      return ok(reply, {
        auditLogs: auditLogs.map((log) => ({
          id: log.id,
          action: log.action,
          module: log.module,
          user: log.user?.name ?? "System",
          entityType: log.entityType,
          entityId: log.entityId,
          createdAt: log.createdAt.toISOString(),
        })),
        stockMovements: movements.map((movement) => ({
          id: movement.id,
          medicineName: movement.medicine.name,
          batchNumber: movement.batch?.batchNumber ?? null,
          type: movement.type,
          quantityChange: movement.quantityChange,
          createdAt: movement.createdAt.toISOString(),
        })),
      });
    },
  );
}
