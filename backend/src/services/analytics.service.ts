import { prisma } from "../lib/prisma.js";

const num = (value: unknown): number => {
  if (value == null) return 0;
  const parsed = Number(value.toString());
  return Number.isFinite(parsed) ? Math.round(parsed * 100) / 100 : 0;
};

export interface SalesSummary {
  saleCount: number;
  grossSales: number;
  discounts: number;
  tax: number;
  refunds: number;
  netSales: number;
  cogs: number;
  grossProfit: number;
  averageSale: number;
}

export async function salesSummary(from: Date, to: Date): Promise<SalesSummary> {
  const rows = await prisma.$queryRaw<
    Array<{
      sale_count: number;
      gross_total: string;
      discounts: string;
      tax: string;
      refunds: string;
    }>
  >`
    SELECT COUNT(*)::int AS sale_count,
           COALESCE(SUM(grand_total), 0)::text AS gross_total,
           COALESCE(SUM(discount), 0)::text AS discounts,
           COALESCE(SUM(tax), 0)::text AS tax,
           COALESCE(SUM(refunded_total), 0)::text AS refunds
    FROM sales
    WHERE created_at >= ${from} AND created_at < ${to} AND status <> 'REVERSED'
  `;
  const row = rows[0];
  const grossSales = num(row?.gross_total);
  const refunds = num(row?.refunds);
  const netSales = Math.round((grossSales - refunds) * 100) / 100;

  const costRows = await prisma.$queryRaw<Array<{ cogs: string; returned: string }>>`
    SELECT
      COALESCE((
        SELECT SUM(a.quantity * a.unit_cost)
        FROM sale_batch_allocations a
        JOIN sale_items si ON si.id = a.sale_item_id
        JOIN sales s ON s.id = si.sale_id
        WHERE s.created_at >= ${from} AND s.created_at < ${to} AND s.status <> 'REVERSED'
      ), 0)::text AS cogs,
      COALESCE((
        SELECT SUM(cri.quantity * COALESCE(cost.unit_cost, 0))
        FROM customer_return_items cri
        JOIN customer_returns cr ON cr.id = cri.return_id
        LEFT JOIN LATERAL (
          SELECT SUM(a.unit_cost * a.quantity) / NULLIF(SUM(a.quantity), 0) AS unit_cost
          FROM sale_batch_allocations a
          WHERE a.sale_item_id = cri.sale_item_id
        ) cost ON true
        WHERE cr.created_at >= ${from} AND cr.created_at < ${to}
          AND cr.status IN ('APPROVED', 'REFUNDED')
      ), 0)::text AS returned
    `;
  const cogs = Math.round((num(costRows[0]?.cogs) - num(costRows[0]?.returned)) * 100) / 100;

  return {
    saleCount: row?.sale_count ?? 0,
    grossSales,
    discounts: num(row?.discounts),
    tax: num(row?.tax),
    refunds,
    netSales,
    cogs: Math.max(0, cogs),
    grossProfit: Math.round((netSales - Math.max(0, cogs)) * 100) / 100,
    averageSale:
      (row?.sale_count ?? 0) > 0
        ? Math.round((grossSales / (row?.sale_count ?? 1)) * 100) / 100
        : 0,
  };
}

export async function inventorySummary(today: Date) {
  const rows = await prisma.$queryRaw<
    Array<{ quantity: number; cost: string; retail: string; batches: number }>
  >`
    SELECT COALESCE(SUM(current_qty), 0)::int AS quantity,
           COALESCE(SUM(current_qty * purchase_price), 0)::text AS cost,
           COALESCE(SUM(current_qty * mrp), 0)::text AS retail,
           COUNT(*)::int AS batches
    FROM medicine_batches
    WHERE status = 'ACTIVE' AND current_qty > 0 AND expiry_date > ${today}::date
  `;
  const expired = await prisma.$queryRaw<Array<{ quantity: number; cost: string; batches: number }>>`
    SELECT COALESCE(SUM(current_qty), 0)::int AS quantity,
           COALESCE(SUM(current_qty * purchase_price), 0)::text AS cost,
           COUNT(*)::int AS batches
    FROM medicine_batches
    WHERE current_qty > 0 AND expiry_date <= ${today}::date
      AND status IN ('ACTIVE', 'QUARANTINED', 'EXPIRED')
  `;
  return {
    quantity: rows[0]?.quantity ?? 0,
    costValue: num(rows[0]?.cost),
    retailValue: num(rows[0]?.retail),
    batchCount: rows[0]?.batches ?? 0,
    expiredQuantity: expired[0]?.quantity ?? 0,
    expiredCostValue: num(expired[0]?.cost),
    expiredBatchCount: expired[0]?.batches ?? 0,
  };
}

export async function lowStockCount(today: Date, threshold: number): Promise<number> {
  const rows = await prisma.$queryRaw<Array<{ count: number }>>`
    SELECT COUNT(*)::int AS count FROM (
      SELECT m.id,
             COALESCE(SUM(b.current_qty), 0)::int AS stock,
             GREATEST(COALESCE(m.min_stock_threshold, 0), ${threshold})::int AS threshold
      FROM medicines m
      LEFT JOIN medicine_batches b ON b.medicine_id = m.id
        AND b.status = 'ACTIVE' AND b.current_qty > 0 AND b.expiry_date > ${today}::date
      WHERE m.is_active = true
      GROUP BY m.id
    ) t
    WHERE t.stock <= t.threshold
  `;
  return rows[0]?.count ?? 0;
}

export async function expiringCount(today: Date, leadDays: number): Promise<number> {
  const rows = await prisma.$queryRaw<Array<{ count: number }>>`
    SELECT COUNT(*)::int AS count FROM medicine_batches
    WHERE status = 'ACTIVE' AND current_qty > 0
      AND expiry_date > ${today}::date
      AND expiry_date <= (${today}::date + ${leadDays}::int)
  `;
  return rows[0]?.count ?? 0;
}

export async function salesTrend(months: number, timeZone: string) {
  const rows = await prisma.$queryRaw<
    Array<{ period: string; sales: string; cogs: string }>
  >`
    SELECT to_char(date_trunc('month', local_day), 'YYYY-MM') AS period,
           COALESCE(SUM(grand_total), 0)::text AS sales,
           COALESCE(SUM(cogs), 0)::text AS cogs
    FROM (
      SELECT (s.created_at AT TIME ZONE 'UTC' AT TIME ZONE ${timeZone})::date AS local_day,
             s.grand_total,
             COALESCE((
               SELECT SUM(a.quantity * a.unit_cost)
               FROM sale_items si
               JOIN sale_batch_allocations a ON a.sale_item_id = si.id
               WHERE si.sale_id = s.id
             ), 0) AS cogs
      FROM sales s
      WHERE s.status <> 'REVERSED'
        AND s.created_at >= (date_trunc('month', now()) - (${months - 1} || ' months')::interval)
    ) t
    GROUP BY 1
    ORDER BY 1 ASC
  `;
  return rows.map((row) => ({
    month: row.period,
    sales: num(row.sales),
    cogs: num(row.cogs),
    profit: Math.round((num(row.sales) - num(row.cogs)) * 100) / 100,
  }));
}

export async function salesByCategory(from: Date, to: Date) {
  const rows = await prisma.$queryRaw<
    Array<{ category: string; revenue: string; quantity: number }>
  >`
    SELECT c.name AS category,
           COALESCE(SUM(si.line_total), 0)::text AS revenue,
           COALESCE(SUM(si.quantity), 0)::int AS quantity
    FROM sale_items si
    JOIN sales s ON s.id = si.sale_id
    JOIN medicines m ON m.id = si.medicine_id
    JOIN categories c ON c.id = m.category_id
    WHERE s.created_at >= ${from} AND s.created_at < ${to} AND s.status <> 'REVERSED'
    GROUP BY c.name
    ORDER BY revenue DESC
  `;
  return rows.map((row) => ({
    name: row.category,
    revenue: num(row.revenue),
    quantity: row.quantity,
  }));
}

export async function topMedicines(from: Date, to: Date, limit = 5) {
  const rows = await prisma.$queryRaw<
    Array<{ medicine: string; quantity: number; revenue: string }>
  >`
    SELECT m.name AS medicine,
           COALESCE(SUM(si.quantity), 0)::int AS quantity,
           COALESCE(SUM(si.line_total), 0)::text AS revenue
    FROM sale_items si
    JOIN sales s ON s.id = si.sale_id
    JOIN medicines m ON m.id = si.medicine_id
    WHERE s.created_at >= ${from} AND s.created_at < ${to} AND s.status <> 'REVERSED'
    GROUP BY m.id, m.name
    ORDER BY revenue DESC
    LIMIT ${limit}
  `;
  return rows.map((row) => ({
    medicine: row.medicine,
    quantity: row.quantity,
    revenue: num(row.revenue),
  }));
}

export async function paymentBreakdown(from: Date, to: Date) {
  const rows = await prisma.$queryRaw<
    Array<{ method: string; amount: string; count: number }>
  >`
    SELECT p.method::text AS method,
           COALESCE(SUM(p.amount), 0)::text AS amount,
           COUNT(*)::int AS count
    FROM payments p
    JOIN sales s ON s.id = p.sale_id
    WHERE s.created_at >= ${from} AND s.created_at < ${to} AND s.status <> 'REVERSED'
    GROUP BY p.method
    ORDER BY amount DESC
  `;
  return rows.map((row) => ({
    method: row.method,
    amount: num(row.amount),
    count: row.count,
  }));
}

export async function cashierPerformance(from: Date, to: Date) {
  const rows = await prisma.$queryRaw<
    Array<{ cashier: string; sales: string; sale_count: number }>
  >`
    SELECT u.name AS cashier,
           COALESCE(SUM(s.grand_total), 0)::text AS sales,
           COUNT(*)::int AS sale_count
    FROM sales s
    JOIN users u ON u.id = s.cashier_id
    WHERE s.created_at >= ${from} AND s.created_at < ${to} AND s.status <> 'REVERSED'
    GROUP BY u.id, u.name
    ORDER BY sales DESC
  `;
  return rows.map((row) => ({
    cashier: row.cashier,
    sales: num(row.sales),
    saleCount: row.sale_count,
  }));
}

export async function dailySalesSeries(from: Date, to: Date, timeZone: string) {
  const rows = await prisma.$queryRaw<
    Array<{ day: string; sales: string; sale_count: number }>
  >`
    SELECT to_char((s.created_at AT TIME ZONE 'UTC' AT TIME ZONE ${timeZone})::date, 'YYYY-MM-DD') AS day,
           COALESCE(SUM(s.grand_total), 0)::text AS sales,
           COUNT(*)::int AS sale_count
    FROM sales s
    WHERE s.created_at >= ${from} AND s.created_at < ${to} AND s.status <> 'REVERSED'
    GROUP BY 1
    ORDER BY 1 ASC
  `;
  return rows.map((row) => ({
    day: row.day,
    sales: num(row.sales),
    saleCount: row.sale_count,
  }));
}

export async function purchasesSummary(from: Date, to: Date) {
  const rows = await prisma.$queryRaw<
    Array<{ orders: number; total: string }>
  >`
    SELECT COUNT(*)::int AS orders, COALESCE(SUM(total_amount), 0)::text AS total
    FROM purchase_orders
    WHERE created_at >= ${from} AND created_at < ${to} AND status <> 'CANCELLED'
  `;
  const returns = await prisma.$queryRaw<Array<{ total: string; count: number }>>`
    SELECT COALESCE(SUM(total_amount), 0)::text AS total, COUNT(*)::int AS count
    FROM supplier_returns
    WHERE created_at >= ${from} AND created_at < ${to}
      AND status IN ('CONFIRMED', 'CREDITED', 'SETTLED')
  `;
  return {
    orderCount: rows[0]?.orders ?? 0,
    purchaseValue: num(rows[0]?.total),
    supplierReturnValue: num(returns[0]?.total),
    supplierReturnCount: returns[0]?.count ?? 0,
  };
}

export async function supplierPurchases(from: Date, to: Date) {
  const rows = await prisma.$queryRaw<
    Array<{ supplier: string; orders: number; total: string; returns: string }>
  >`
    SELECT s.name AS supplier,
           COUNT(DISTINCT po.id)::int AS orders,
           COALESCE(SUM(po.total_amount), 0)::text AS total,
           COALESCE((
             SELECT SUM(sr.total_amount) FROM supplier_returns sr
             WHERE sr.supplier_id = s.id
               AND sr.created_at >= ${from} AND sr.created_at < ${to}
               AND sr.status IN ('CONFIRMED', 'CREDITED', 'SETTLED')
           ), 0)::text AS returns
    FROM suppliers s
    LEFT JOIN purchase_orders po ON po.supplier_id = s.id
      AND po.created_at >= ${from} AND po.created_at < ${to} AND po.status <> 'CANCELLED'
    GROUP BY s.id, s.name
    HAVING COUNT(DISTINCT po.id) > 0
    ORDER BY total DESC
  `;
  return rows.map((row) => ({
    supplier: row.supplier,
    orderCount: row.orders,
    purchaseValue: num(row.total),
    supplierReturnValue: num(row.returns),
  }));
}

export async function stockMovementSummary(from: Date, to: Date) {
  const rows = await prisma.$queryRaw<
    Array<{ type: string; quantity: number; movements: number }>
  >`
    SELECT type::text AS type,
           COALESCE(SUM(quantity_change), 0)::int AS quantity,
           COUNT(*)::int AS movements
    FROM stock_movements
    WHERE created_at >= ${from} AND created_at < ${to}
    GROUP BY type
    ORDER BY type ASC
  `;
  return rows.map((row) => ({
    type: row.type,
    quantityChange: row.quantity,
    movements: row.movements,
  }));
}

export async function inventoryReport(today: Date) {
  const rows = await prisma.$queryRaw<
    Array<{
      medicine_id: string;
      medicine: string;
      category: string;
      stock: number;
      threshold: number;
      cost_value: string;
      retail_value: string;
      earliest_expiry: Date | null;
    }>
  >`
    SELECT m.id AS medicine_id, m.name AS medicine, c.name AS category,
           COALESCE(SUM(b.current_qty), 0)::int AS stock,
           GREATEST(COALESCE(m.min_stock_threshold, 0), 0)::int AS threshold,
           COALESCE(SUM(b.current_qty * b.purchase_price), 0)::text AS cost_value,
           COALESCE(SUM(b.current_qty * b.mrp), 0)::text AS retail_value,
           MIN(b.expiry_date) AS earliest_expiry
    FROM medicines m
    JOIN categories c ON c.id = m.category_id
    LEFT JOIN medicine_batches b ON b.medicine_id = m.id
      AND b.status = 'ACTIVE' AND b.current_qty > 0 AND b.expiry_date > ${today}::date
    WHERE m.is_active = true
    GROUP BY m.id, m.name, c.name
    ORDER BY stock ASC, m.name ASC
  `;
  return rows.map((row) => ({
    medicineId: row.medicine_id,
    medicine: row.medicine,
    category: row.category,
    stock: row.stock,
    threshold: row.threshold,
    lowStock: row.stock <= row.threshold,
    costValue: num(row.cost_value),
    retailValue: num(row.retail_value),
    earliestExpiry: row.earliest_expiry?.toISOString().slice(0, 10) ?? null,
  }));
}
