import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { api, loginAdmin, makeApp, type TestAuth } from "./helpers/app.js";
import {
  TODAY,
  createAdmin,
  createBatch,
  createCategory,
  createMedicine,
  createSupplier,
  resetDatabase,
} from "./helpers/db.js";

const TODAY_KEY = TODAY.toISOString().slice(0, 10);
const RANGE = `from=${TODAY_KEY}&to=${TODAY_KEY}`;

let app: FastifyInstance;
let auth: TestAuth;
let categoryId: string;

beforeAll(async () => {
  await resetDatabase();
  await createAdmin();
  app = await makeApp();
  auth = await loginAdmin(app);
  categoryId = (await createCategory()).id;
});

beforeEach(async () => {
  await prisma.refund.deleteMany();
  await prisma.customerReturnBatchAllocation.deleteMany();
  await prisma.customerReturnItem.deleteMany();
  await prisma.customerReturn.deleteMany();
  await prisma.debitNote.deleteMany();
  await prisma.supplierReturnItem.deleteMany();
  await prisma.supplierReturn.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.saleBatchAllocation.deleteMany();
  await prisma.saleItem.deleteMany();
  await prisma.sale.deleteMany();
  await prisma.purchaseOrderReceiptItem.deleteMany();
  await prisma.purchaseOrderReceipt.deleteMany();
  await prisma.purchaseOrderItem.deleteMany();
  await prisma.purchaseOrder.deleteMany();
  await prisma.stockMovement.deleteMany();
  await prisma.medicineBatch.deleteMany();
  await prisma.medicine.deleteMany();
  await prisma.supplier.deleteMany();
});

afterAll(async () => {
  await app.close();
});

async function setupStock(quantity = 20, expiryInDays = 300) {
  const supplier = await createSupplier();
  const medicine = await createMedicine({ categoryId, purchasePrice: 100, mrp: 150 });
  const batch = await createBatch({
    medicineId: medicine.id,
    supplierId: supplier.id,
    quantity,
    expiryInDays,
    purchasePrice: 100,
    mrp: 150,
  });
  return { supplier, medicine, batch };
}

async function sell(medicineId: string, quantity: number, discountPercent = 0) {
  const response = await api(app, auth, "POST", "/pos/sales", {
    items: [{ medicineId, quantity }],
    discountPercent,
    paymentMethod: "CASH",
  });
  expect(response.statusCode).toBe(201);
  return response.json().data;
}

async function report(path: string) {
  const response = await api(app, auth, "GET", `${path}?${RANGE}`);
  expect(response.statusCode).toBe(200);
  return response.json().data;
}

describe("sales finance reports", () => {
  it("computes gross sales, discounts, COGS and gross profit from posted sales", async () => {
    const { medicine } = await setupStock(20);

    // 4 x 150 = 600 gross, 10% discount = 60, payable 540, cost 4 x 100 = 400.
    await sell(medicine.id, 4, 10);

    const sales = await report("/reports/sales");
    expect(sales.summary).toMatchObject({
      saleCount: 1,
      grossSales: 540,
      discounts: 60,
      refunds: 0,
      netSales: 540,
      cogs: 400,
      grossProfit: 140,
      averageSale: 540,
    });
    expect(sales.range).toEqual({ from: TODAY_KEY, to: TODAY_KEY });
    expect(sales.daily).toHaveLength(1);
    expect(sales.daily[0]).toMatchObject({ day: TODAY_KEY, sales: 540, saleCount: 1 });
    expect(sales.payments).toEqual([
      expect.objectContaining({ method: "CASH", amount: 540, count: 1 }),
    ]);
    expect(sales.categories[0]).toMatchObject({ name: "Tablets", revenue: 600, quantity: 4 });
    expect(sales.medicines[0]).toMatchObject({ quantity: 4, revenue: 600 });

    const pnl = await report("/reports/profit-loss");
    expect(pnl.revenue).toMatchObject({
      grossSales: 540,
      discounts: 60,
      customerRefunds: 0,
      netSales: 540,
    });
    expect(pnl.costOfGoodsSold).toBe(400);
    expect(pnl.grossProfit).toBe(140);
    expect(pnl.netProfit).toBeNull();
    expect(pnl.operatingExpenses.value).toBe(0);
    expect(pnl.operatingProfit).toBe(140);
  });

  it("nets approved customer refunds against sales and reverses the returned COGS", async () => {
    const { medicine } = await setupStock(20);
    const sale = await sell(medicine.id, 4);

    const created = await api(app, auth, "POST", "/customer-returns", {
      saleId: sale.id,
      reason: "Customer Changed Mind",
      items: [{ saleItemId: sale.items[0].id, quantity: 2 }],
    });
    expect(created.statusCode).toBe(201);
    const record = created.json().data;

    // Pending inspection must not affect the financials yet.
    const pending = await report("/reports/sales");
    expect(pending.summary.refunds).toBe(0);
    expect(pending.summary.cogs).toBe(400);

    const approved = await api(app, auth, "POST", `/customer-returns/${record.id}/approve`, {
      items: [{ returnItemId: record.items[0].id, disposition: "SALEABLE" }],
    });
    expect(approved.statusCode).toBe(200);

    const refunded = await api(app, auth, "POST", `/customer-returns/${record.id}/refund`, {
      method: "CASH",
    });
    expect(refunded.statusCode).toBe(200);

    const sales = await report("/reports/sales");
    expect(sales.summary).toMatchObject({
      saleCount: 1,
      grossSales: 600,
      refunds: 300,
      netSales: 300,
      cogs: 200,
      grossProfit: 100,
    });
  });

  it("excludes reversed sales from revenue, COGS and cashier totals", async () => {
    const { medicine } = await setupStock(20);
    const sale = await sell(medicine.id, 2);

    const missingReason = await api(app, auth, "POST", `/sales/${sale.id}/reverse`, {});
    expect(missingReason.statusCode).toBe(400);

    const reversed = await api(app, auth, "POST", `/sales/${sale.id}/reverse`, {
      reason: "Entered in error at the counter",
    });
    expect(reversed.statusCode).toBe(200);

    const duplicate = await api(app, auth, "POST", `/sales/${sale.id}/reverse`, {
      reason: "Attempted second reversal",
    });
    expect(duplicate.statusCode).toBe(409);

    const sales = await report("/reports/sales");
    expect(sales.summary).toMatchObject({
      saleCount: 0,
      grossSales: 0,
      refunds: 0,
      netSales: 0,
      cogs: 0,
      grossProfit: 0,
      averageSale: 0,
    });
    expect(sales.daily).toEqual([]);
    expect(sales.cashiers).toEqual([]);
    expect(sales.payments).toEqual([]);

    const stock = await prisma.medicineBatch.findFirstOrThrow();
    expect(stock.currentQty).toBe(20);
  });
});

describe("inventory and purchase reports", () => {
  it("values saleable stock and reports expired stock separately", async () => {
    const { medicine } = await setupStock(20);
    const supplier = await prisma.supplier.findFirstOrThrow();
    await createBatch({
      medicineId: medicine.id,
      supplierId: supplier.id,
      batchNumber: `EXPIRED-${Date.now()}`,
      quantity: 5,
      expiryInDays: -3,
      purchasePrice: 100,
      mrp: 150,
      status: "EXPIRED",
    });

    const inventory = await report("/reports/inventory");
    expect(inventory.summary).toMatchObject({
      quantity: 20,
      costValue: 2000,
      retailValue: 3000,
      batchCount: 1,
      expiredQuantity: 5,
      expiredCostValue: 500,
      expiredBatchCount: 1,
    });
    expect(inventory.rows).toHaveLength(1);
    expect(inventory.rows[0]).toMatchObject({
      medicine: "Test Paracetamol 500mg",
      category: "Tablets",
      stock: 20,
      costValue: 2000,
      retailValue: 3000,
      lowStock: false,
    });

    const expiry = await api(app, auth, "GET", "/reports/expiry?withinDays=30");
    expect(expiry.statusCode).toBe(200);
    const expiryBody = expiry.json().data;
    expect(expiryBody.expiredCount).toBe(1);
    expect(expiryBody.expiringCount).toBe(0);
    expect(expiryBody.rows[0]).toMatchObject({ quantity: 5, expired: true, valuation: 500 });
  });

  it("summarises purchase orders and stock movements", async () => {
    const { supplier, medicine } = await setupStock(20);

    const po = await api(app, auth, "POST", "/purchase-orders", {
      supplierId: supplier.id,
      submit: true,
      items: [{ medicineId: medicine.id, orderedQty: 10, unitPrice: 90 }],
    });
    expect(po.statusCode).toBe(201);
    expect(po.json().data.totalAmount).toBe(900);

    await sell(medicine.id, 3);

    const purchases = await report("/reports/purchases");
    expect(purchases.summary).toMatchObject({
      orderCount: 1,
      purchaseValue: 900,
      supplierReturnValue: 0,
      supplierReturnCount: 0,
    });
    expect(purchases.suppliers[0]).toMatchObject({
      supplier: supplier.name,
      orderCount: 1,
      purchaseValue: 900,
    });
    expect(purchases.outstandingOrders).toHaveLength(1);
    expect(purchases.outstandingOrders[0]).toMatchObject({
      poNumber: po.json().data.poNumber,
      status: "ORDERED",
      totalAmount: 900,
      outstandingLines: 1,
    });

    const movements = await report("/reports/stock-movements");
    expect(movements.rows).toEqual([
      expect.objectContaining({ type: "SALE", quantityChange: -3, movements: 1 }),
    ]);

    const csv = await api(
      app,
      auth,
      "GET",
      `/reports/inventory?${RANGE}&format=csv`,
    );
    expect(csv.statusCode).toBe(200);
    expect(csv.headers["content-type"]).toContain("text/csv");
    expect(csv.body.split("\n")[0]).toContain("medicine");
  });
});
