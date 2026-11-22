import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { api, loginAdmin, makeApp, type TestAuth } from "./helpers/app.js";
import {
  createAdmin,
  createBatch,
  createCategory,
  createMedicine,
  resetDatabase,
} from "./helpers/db.js";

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
  await prisma.saleBatchAllocation.deleteMany();
  await prisma.saleItem.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.sale.deleteMany();
  await prisma.stockMovement.deleteMany();
  await prisma.medicineBatch.deleteMany();
  await prisma.medicine.deleteMany();
});

afterAll(async () => {
  await app.close();
});

async function medicineWithBatches(
  batches: Array<{ quantity: number; expiryInDays: number; status?: "ACTIVE" | "EXPIRED" | "QUARANTINED" }>,
) {
  const medicine = await createMedicine({ categoryId });
  for (const [index, batch] of batches.entries()) {
    await createBatch({
      medicineId: medicine.id,
      batchNumber: `FEFO-${index}-${Date.now()}`,
      quantity: batch.quantity,
      expiryInDays: batch.expiryInDays,
      status: batch.status,
      purchasePrice: 100,
      mrp: 150,
    });
  }
  return medicine;
}

describe("FEFO inventory allocation", () => {
  it("allocates the earliest-expiring saleable batch first", async () => {
    const medicine = await medicineWithBatches([
      { quantity: 5, expiryInDays: 60 },
      { quantity: 10, expiryInDays: 300 },
    ]);

    const quote = await api(app, auth, "POST", "/pos/quote", {
      items: [{ medicineId: medicine.id, quantity: 7 }],
    });
    expect(quote.statusCode).toBe(200);
    const allocations = quote.json().data.lines[0].allocations;
    expect(allocations).toHaveLength(2);
    expect(allocations[0].quantity).toBe(5);
    expect(allocations[1].quantity).toBe(2);
    expect(new Date(allocations[0].expiryDate).getTime()).toBeLessThan(
      new Date(allocations[1].expiryDate).getTime(),
    );
  });

  it("never allocates expired or quarantined batches", async () => {
    const medicine = await medicineWithBatches([
      { quantity: 100, expiryInDays: -1, status: "EXPIRED" },
      { quantity: 100, expiryInDays: 200, status: "QUARANTINED" },
      { quantity: 4, expiryInDays: 90 },
    ]);

    const quote = await api(app, auth, "POST", "/pos/quote", {
      items: [{ medicineId: medicine.id, quantity: 5 }],
    });
    expect(quote.statusCode).toBe(409);
    expect(quote.json().error.code).toBe("INSUFFICIENT_STOCK");
  });

  it("deducts stock, records FEFO allocations and movements, and rejects partial payment", async () => {
    const medicine = await medicineWithBatches([
      { quantity: 3, expiryInDays: 30 },
      { quantity: 9, expiryInDays: 400 },
    ]);

    const partial = await api(app, auth, "POST", "/pos/sales", {
      items: [{ medicineId: medicine.id, quantity: 4 }],
      amountPaid: 1,
    });
    expect(partial.statusCode).toBe(400);
    expect(await prisma.sale.count()).toBe(0);

    const sale = await api(app, auth, "POST", "/pos/sales", {
      items: [{ medicineId: medicine.id, quantity: 4 }],
      paymentMethod: "CASH",
    });
    expect(sale.statusCode).toBe(201);
    const body = sale.json().data;
    expect(body.netTotal).toBe(600);
    expect(body.items[0].allocations).toHaveLength(2);

    const batches = await prisma.medicineBatch.findMany({
      where: { medicineId: medicine.id },
      orderBy: { expiryDate: "asc" },
    });
    expect(batches[0]?.currentQty).toBe(0);
    expect(batches[1]?.currentQty).toBe(8);

    const movements = await prisma.stockMovement.findMany({ where: { medicineId: medicine.id } });
    expect(movements).toHaveLength(2);
    expect(movements.every((movement) => movement.type === "SALE")).toBe(true);
    expect(movements.every((movement) => movement.quantityChange < 0)).toBe(true);
  });

  it("does not oversell under concurrent checkouts", async () => {
    const medicine = await medicineWithBatches([{ quantity: 10, expiryInDays: 120 }]);

    const attempt = () =>
      api(app, auth, "POST", "/pos/sales", {
        items: [{ medicineId: medicine.id, quantity: 7 }],
      });
    const [first, second] = await Promise.all([attempt(), attempt()]);
    const statuses = [first.statusCode, second.statusCode].sort();
    expect(statuses).toEqual([201, 409]);

    const batch = await prisma.medicineBatch.findFirstOrThrow({
      where: { medicineId: medicine.id },
    });
    expect(batch.currentQty).toBe(3);
    expect(batch.currentQty).toBeGreaterThanOrEqual(0);
    expect(await prisma.sale.count()).toBe(1);
  });

  it("returns the same sale for a repeated idempotency key", async () => {
    const medicine = await medicineWithBatches([{ quantity: 10, expiryInDays: 90 }]);
    const headers = { "idempotency-key": `test-key-${Date.now()}` };
    const payload = { items: [{ medicineId: medicine.id, quantity: 2 }] };

    const first = await api(app, auth, "POST", "/pos/sales", payload, headers);
    const second = await api(app, auth, "POST", "/pos/sales", payload, headers);
    expect(first.statusCode).toBe(201);
    expect(second.statusCode).toBe(201);
    expect(second.json().data.id).toBe(first.json().data.id);
    expect(await prisma.sale.count()).toBe(1);

    const batch = await prisma.medicineBatch.findFirstOrThrow({
      where: { medicineId: medicine.id },
    });
    expect(batch.currentQty).toBe(8);
  });

  it("supports manual stock entry and adjustments without allowing negative stock", async () => {
    const medicine = await createMedicine({ categoryId });

    const entry = await api(app, auth, "POST", "/inventory/manual-entry", {
      medicineId: medicine.id,
      batchNumber: "MANUAL-1",
      expiryDate: "2028-12-31",
      quantity: 20,
      purchasePrice: 90,
      mrp: 140,
      location: "Rack A1",
    });
    expect(entry.statusCode).toBe(201);
    const batchId = entry.json().data.batch.id;

    const adjustment = await api(app, auth, "POST", "/inventory/adjustments", {
      batchId,
      direction: "OUT",
      quantity: 5,
      reason: "Damaged during handling",
    });
    expect(adjustment.statusCode).toBe(200);

    const tooMuch = await api(app, auth, "POST", "/inventory/adjustments", {
      batchId,
      direction: "OUT",
      quantity: 100,
      reason: "Invalid adjustment",
    });
    expect(tooMuch.statusCode).toBe(409);

    const batch = await prisma.medicineBatch.findUniqueOrThrow({ where: { id: batchId } });
    expect(batch.currentQty).toBe(15);
  });
});
