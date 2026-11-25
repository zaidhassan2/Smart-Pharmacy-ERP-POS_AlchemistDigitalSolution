import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requirePermission } from "../../auth/session.js";
import { csvHeaders, toCsv } from "../../lib/csv.js";
import {
  addDaysToDateOnly,
  isDateOnlyString,
  localDateOnly,
  parseDateOnly,
  todayInTimeZone,
  zonedDayRange,
  zonedTimeToUtc,
} from "../../lib/dates.js";
import { errors } from "../../lib/errors.js";
import { ok, parse } from "../../lib/http.js";
import { prisma } from "../../lib/prisma.js";
import {
  cashierPerformance,
  dailySalesSeries,
  inventoryReport,
  inventorySummary,
  lowStockCount,
  paymentBreakdown,
  purchasesSummary,
  salesByCategory,
  salesSummary,
  salesTrend,
  stockMovementSummary,
  supplierPurchases,
  topMedicines,
} from "../../services/analytics.service.js";
import { getOperationalContext } from "../../services/settings.service.js";

const reportQuery = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  format: z.enum(["json", "csv"]).default("json"),
  groupBy: z.enum(["day", "month"]).default("day"),
});

function resolveRange(
  query: { from?: string; to?: string },
  timeZone: string,
): { from: Date; to: Date; label: { from: string; to: string } } {
  const today = todayInTimeZone(timeZone);
  const defaultFrom = addDaysToDateOnly(today, -29);

  const parseBoundary = (value: string | undefined, fallback: Date): Date => {
    if (!value) return fallback;
    if (!isDateOnlyString(value)) {
      throw errors.validation("Dates must use YYYY-MM-DD format");
    }
    return parseDateOnly(value);
  };

  const fromDate = parseBoundary(query.from, defaultFrom);
  const toDate = parseBoundary(query.to, today);
  if (fromDate.getTime() > toDate.getTime()) {
    throw errors.validation("The start date must be on or before the end date");
  }

  const from = zonedTimeToUtc(
    fromDate.getUTCFullYear(),
    fromDate.getUTCMonth() + 1,
    fromDate.getUTCDate(),
    0,
    0,
    0,
    timeZone,
  );
  const endExclusive = addDaysToDateOnly(toDate, 1);
  const to = zonedTimeToUtc(
    endExclusive.getUTCFullYear(),
    endExclusive.getUTCMonth() + 1,
    endExclusive.getUTCDate(),
    0,
    0,
    0,
    timeZone,
  );

  return {
    from,
    to,
    label: {
      from: fromDate.toISOString().slice(0, 10),
      to: toDate.toISOString().slice(0, 10),
    },
  };
}

export async function reportRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/reports/sales",
    { schema: { tags: ["reports"], summary: "Sales report with breakdowns" } },
    async (request, reply) => {
      requirePermission(request, "reports.financial");
      const query = parse(reportQuery, request.query);
      const context = await getOperationalContext();
      const range = resolveRange(query, context.timeZone);

      const [summary, daily, categories, medicines, cashiers, payments] = await Promise.all([
        salesSummary(range.from, range.to),
        dailySalesSeries(range.from, range.to, context.timeZone),
        salesByCategory(range.from, range.to),
        topMedicines(range.from, range.to, 50),
        cashierPerformance(range.from, range.to),
        paymentBreakdown(range.from, range.to),
      ]);

      if (query.format === "csv") {
        return reply
          .headers(csvHeaders(`sales-${range.label.from}_${range.label.to}.csv`))
          .send(toCsv(daily));
      }

      return ok(reply, {
        currency: context.currency,
        range: range.label,
        summary,
        daily,
        categories,
        medicines,
        cashiers,
        payments,
        trend: await salesTrend(6, context.timeZone),
      });
    },
  );

  app.get(
    "/reports/purchases",
    { schema: { tags: ["reports"], summary: "Purchase and supplier return report" } },
    async (request, reply) => {
      requirePermission(request, "reports.financial");
      const query = parse(reportQuery, request.query);
      const context = await getOperationalContext();
      const range = resolveRange(query, context.timeZone);

      const [summary, suppliers, outstandingOrders, supplierReturns] = await Promise.all([
        purchasesSummary(range.from, range.to),
        supplierPurchases(range.from, range.to),
        prisma.purchaseOrder.findMany({
          where: { status: { in: ["ORDERED", "PARTIALLY_RECEIVED"] } },
          include: {
            supplier: true,
            items: { include: { medicine: { include: { category: true } } } },
          },
          orderBy: { expectedDeliveryDate: "asc" },
          take: 100,
        }),
        prisma.supplierReturn.findMany({
          where: {
            createdAt: { gte: range.from, lt: range.to },
            status: { in: ["CONFIRMED", "CREDITED", "SETTLED"] },
          },
          include: {
            supplier: true,
            items: { include: { medicine: true, batch: true } },
            debitNote: true,
          },
          orderBy: { createdAt: "desc" },
          take: 100,
        }),
      ]);

      if (query.format === "csv") {
        return reply
          .headers(csvHeaders(`purchases-${range.label.from}_${range.label.to}.csv`))
          .send(toCsv(suppliers));
      }

      return ok(reply, {
        currency: context.currency,
        range: range.label,
        summary,
        suppliers,
        outstandingOrders: outstandingOrders.map((order) => ({
          id: order.id,
          poNumber: order.poNumber,
          supplierName: order.supplier.name,
          status: order.status,
          orderDate: order.orderDate.toISOString().slice(0, 10),
          expectedDeliveryDate: order.expectedDeliveryDate?.toISOString().slice(0, 10) ?? null,
          totalAmount: Number(order.totalAmount),
          outstandingLines: order.items.filter((item) => item.receivedQty < item.orderedQty).length,
        })),
        supplierReturns: supplierReturns.map((record) => ({
          id: record.id,
          returnNumber: record.returnNumber,
          debitNoteNumber: record.debitNote?.debitNoteNumber ?? null,
          supplierName: record.supplier.name,
          status: record.status,
          totalAmount: Number(record.totalAmount),
          createdAt: record.createdAt.toISOString(),
          items: record.items.map((item) => ({
            medicineName: item.medicine.name,
            batchNumber: item.batch.batchNumber,
            quantity: item.quantity,
            totalAmount: Number(item.totalAmount),
          })),
        })),
      });
    },
  );

  app.get(
    "/reports/profit-loss",
    { schema: { tags: ["reports"], summary: "Profit and loss summary" } },
    async (request, reply) => {
      requirePermission(request, "reports.financial");
      const query = parse(reportQuery, request.query);
      const context = await getOperationalContext();
      const range = resolveRange(query, context.timeZone);

      // expenseDate is a business DATE; compare against pharmacy-local date
      // bounds rather than the report's UTC instant range.
      const expenseFrom = localDateOnly(range.from, context.timeZone);
      const expenseTo = localDateOnly(range.to, context.timeZone);
      const [summary, purchases, trend, expenses] = await Promise.all([
        salesSummary(range.from, range.to),
        purchasesSummary(range.from, range.to),
        salesTrend(6, context.timeZone),
        prisma.expense.aggregate({
          where: { expenseDate: { gte: expenseFrom, lt: expenseTo } },
          _sum: { amount: true },
        }),
      ]);
      const operatingExpenseTotal = Math.round(
        Number(expenses._sum.amount?.toString() ?? 0) * 100,
      ) / 100;
      const grossProfit = summary.grossProfit;
      const operatingProfit = Math.round((grossProfit - operatingExpenseTotal) * 100) / 100;

      return ok(reply, {
        currency: context.currency,
        range: range.label,
        revenue: {
          grossSales: summary.grossSales,
          discounts: summary.discounts,
          tax: summary.tax,
          customerRefunds: summary.refunds,
          netSales: summary.netSales,
        },
        costOfGoodsSold: summary.cogs,
        grossProfit: summary.grossProfit,
        supplierReturns: {
          value: purchases.supplierReturnValue,
          count: purchases.supplierReturnCount,
          note: "Supplier return credits are tracked separately and are not netted into gross profit.",
        },
        operatingExpenses: {
          value: operatingExpenseTotal,
          note: "Recorded operating expenses within the selected period.",
        },
        operatingProfit,
        // Net profit is intentionally not reported: items such as interest,
        // tax and non-operating income are not tracked by this system.
        netProfit: null,
        trend,
      });
    },
  );

  app.get(
    "/reports/inventory",
    { schema: { tags: ["reports"], summary: "Inventory valuation and stock report" } },
    async (request, reply) => {
      requirePermission(request, "reports.inventory");
      const query = parse(reportQuery, request.query);
      const context = await getOperationalContext();
      const [summary, rows, lowStock, movements] = await Promise.all([
        inventorySummary(context.today),
        inventoryReport(context.today),
        lowStockCount(context.today, context.lowStockThreshold),
        stockMovementSummary(resolveRange(query, context.timeZone).from, resolveRange(query, context.timeZone).to),
      ]);

      if (query.format === "csv") {
        return reply.headers(csvHeaders("inventory-valuation.csv")).send(toCsv(rows));
      }

      return ok(reply, {
        currency: context.currency,
        summary,
        lowStockCount: lowStock,
        rows,
        movements,
      });
    },
  );

  app.get(
    "/reports/expiry",
    { schema: { tags: ["reports"], summary: "Expired and expiring stock report" } },
    async (request, reply) => {
      requirePermission(request, "reports.inventory");
      const context = await getOperationalContext();
      const query = parse(
        reportQuery.extend({
          withinDays: z.coerce.number().int().min(0).max(730).default(90),
        }),
        request.query,
      );
      const horizon = addDaysToDateOnly(context.today, query.withinDays);
      const batches = await prisma.medicineBatch.findMany({
        where: {
          currentQty: { gt: 0 },
          status: { in: ["ACTIVE", "QUARANTINED", "EXPIRED"] },
          expiryDate: { lte: horizon },
        },
        include: { medicine: { include: { category: true } }, supplier: true },
        orderBy: { expiryDate: "asc" },
      });
      const rows = batches.map((batch) => {
        const daysRemaining = Math.round(
          (batch.expiryDate.getTime() - context.today.getTime()) / 86_400_000,
        );
        return {
          batchId: batch.id,
          medicine: batch.medicine.name,
          category: batch.medicine.category.name,
          supplier: batch.supplier?.name ?? "",
          batchNumber: batch.batchNumber,
          expiryDate: batch.expiryDate.toISOString().slice(0, 10),
          daysRemaining,
          quantity: batch.currentQty,
          status: batch.status,
          valuation: Math.round(batch.currentQty * Number(batch.purchasePrice.toString()) * 100) / 100,
          expired: daysRemaining <= 0,
        };
      });
      if (query.format === "csv") {
        return reply.headers(csvHeaders("expiry-report.csv")).send(toCsv(rows));
      }
      return ok(reply, {
        currency: context.currency,
        withinDays: query.withinDays,
        expiredCount: rows.filter((row) => row.expired).length,
        expiringCount: rows.filter((row) => !row.expired).length,
        valuation: Math.round(rows.reduce((sum, row) => sum + row.valuation, 0) * 100) / 100,
        rows,
      });
    },
  );

  app.get(
    "/reports/stock-movements",
    { schema: { tags: ["reports"], summary: "Stock movement summary by type" } },
    async (request, reply) => {
      requirePermission(request, "reports.inventory");
      const query = parse(reportQuery, request.query);
      const context = await getOperationalContext();
      const range = resolveRange(query, context.timeZone);
      const rows = await stockMovementSummary(range.from, range.to);
      if (query.format === "csv") {
        return reply.headers(csvHeaders("stock-movements.csv")).send(toCsv(rows));
      }
      return ok(reply, { range: range.label, rows });
    },
  );
}
