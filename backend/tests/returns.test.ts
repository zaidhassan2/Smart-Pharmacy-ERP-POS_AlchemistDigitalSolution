import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { api, loginAdmin, makeApp, type TestAuth } from "./helpers/app.js";
import {
  createAdmin,
  createBatch,
  createCategory,
  createCustomer,
  createMedicine,
  createSupplier,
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
  await prisma.stockMovement.deleteMany();
  await prisma.medicineBatch.deleteMany();
  await prisma.medicine.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.supplier.deleteMany();
});

afterAll(async () => {
  await app.close();
});

async function setupStock(quantity = 4, expiryInDays = 200) {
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

async function sell(medicineId: string, quantity: number) {
  const response = await api(app, auth, "POST", "/pos/sales", {
    items: [{ medicineId, quantity }],
  });
  expect(response.statusCode).toBe(201);
  return response.json().data;
}

describe("customer returns and quarantine", () => {
  it("quarantines returned stock until pharmacist inspection", async () => {
    const { medicine, batch } = await setupStock(4);
    const sale = await sell(medicine.id, 4);
    const saleItemId = sale.items[0].id;

    const created = await api(app, auth, "POST", "/customer-returns", {
      saleId: sale.id,
      reason: "Damaged Packaging",
      items: [{ saleItemId, quantity: 2 }],
    });
    expect(created.statusCode).toBe(201);
    const record = created.json().data;
    expect(record.status).toBe("Pending Inspection");
    expect(record.totalRefund).toBe(300);

    const quarantineBatches = await prisma.medicineBatch.findMany({
      where: { medicineId: medicine.id, status: "QUARANTINED" },
    });
    expect(quarantineBatches).toHaveLength(1);
    expect(quarantineBatches[0]?.currentQty).toBe(2);
    expect(quarantineBatches[0]?.sourceBatchId).toBe(batch.id);

    const saleAfter = await prisma.sale.findUniqueOrThrow({ where: { id: sale.id } });
    expect(saleAfter.status).toBe("PARTIALLY_RETURNED");
    expect(saleAfter.refundedTotal.toString()).toBe("0");

    const quote = await api(app, auth, "POST", "/pos/quote", {
      items: [{ medicineId: medicine.id, quantity: 1 }],
    });
    expect(quote.statusCode).toBe(409);
  });

  it("releases approved stock back to saleable inventory and records the refund", async () => {
    const { medicine } = await setupStock(4);
    const sale = await sell(medicine.id, 4);
    const created = await api(app, auth, "POST", "/customer-returns", {
      saleId: sale.id,
      reason: "Wrong Medicine",
      items: [{ saleItemId: sale.items[0].id, quantity: 2 }],
    });
    const record = created.json().data;
    const returnItemId = record.items[0].id;

    const approved = await api(app, auth, "POST", `/customer-returns/${record.id}/approve`, {
      items: [{ returnItemId, disposition: "SALEABLE" }],
      notes: "Sealed pack, returned to shelf",
    });
    expect(approved.statusCode).toBe(200);
    expect(approved.json().data.status).toBe("Approved");

    const saleable = await prisma.medicineBatch.findFirstOrThrow({
      where: { medicineId: medicine.id, status: "ACTIVE" },
    });
    expect(saleable.currentQty).toBe(2);

    const quote = await api(app, auth, "POST", "/pos/quote", {
      items: [{ medicineId: medicine.id, quantity: 2 }],
    });
    expect(quote.statusCode).toBe(200);

    const refund = await api(app, auth, "POST", `/customer-returns/${record.id}/refund`, {
      method: "CASH",
    });
    expect(refund.statusCode).toBe(200);
    expect(refund.json().data.status).toBe("Refunded");
    expect(refund.json().data.refund.amount).toBe(300);

    const saleAfter = await prisma.sale.findUniqueOrThrow({ where: { id: sale.id } });
    expect(saleAfter.refundedTotal.toString()).toBe("300");
    expect(saleAfter.paymentStatus).toBe("PAID");
  });

  it("marks rejected or damaged returns as damaged and never resells them", async () => {
    const { medicine } = await setupStock(2);
    const sale = await sell(medicine.id, 2);
    const created = await api(app, auth, "POST", "/customer-returns", {
      saleId: sale.id,
      reason: "Product Quality Issue",
      items: [{ saleItemId: sale.items[0].id, quantity: 2 }],
    });
    const record = created.json().data;

    const rejected = await api(app, auth, "POST", `/customer-returns/${record.id}/reject`, {
      notes: "Broken seal",
    });
    expect(rejected.statusCode).toBe(200);
    expect(rejected.json().data.status).toBe("Rejected");
    expect(rejected.json().data.items[0].disposition).toBe("DAMAGED");

    const quote = await api(app, auth, "POST", "/pos/quote", {
      items: [{ medicineId: medicine.id, quantity: 1 }],
    });
    expect(quote.statusCode).toBe(409);
  });

  it("refuses to release an expired returned batch as saleable", async () => {
    const { medicine, batch } = await setupStock(2, 10);
    const sale = await sell(medicine.id, 2);
    const created = await api(app, auth, "POST", "/customer-returns", {
      saleId: sale.id,
      reason: "Customer Changed Mind",
      items: [{ saleItemId: sale.items[0].id, quantity: 1 }],
    });
    const record = created.json().data;

    const quarantine = await prisma.medicineBatch.findFirstOrThrow({
      where: { sourceBatchId: batch.id },
    });
    await prisma.medicineBatch.update({
      where: { id: quarantine.id },
      data: { expiryDate: new Date("2020-01-01T00:00:00.000Z") },
    });

    const approved = await api(app, auth, "POST", `/customer-returns/${record.id}/approve`, {
      items: [{ returnItemId: record.items[0].id, disposition: "SALEABLE" }],
    });
    expect(approved.statusCode).toBe(409);
  });
});

describe("supplier returns and debit notes", () => {
  it("deducts stock, issues a debit note, and tracks credit settlement", async () => {
    const { supplier, medicine, batch } = await setupStock(10);

    const draft = await api(app, auth, "POST", "/supplier-returns", {
      supplierId: supplier.id,
      reason: "DAMAGED",
      items: [{ batchId: batch.id, quantity: 3 }],
    });
    expect(draft.statusCode).toBe(201);
    expect(draft.json().data.status).toBe("Pending Distributor Credit");
    expect(draft.json().data.totalAmount).toBe(300);

    const confirmed = await api(app, auth, "POST", `/supplier-returns/${draft.json().data.id}/confirm`);
    expect(confirmed.statusCode).toBe(200);
    expect(confirmed.json().data.debitNoteNumber).toMatch(/^DN-\d{4}-\d{6}$/);

    const batchAfter = await prisma.medicineBatch.findUniqueOrThrow({ where: { id: batch.id } });
    expect(batchAfter.currentQty).toBe(7);
    expect(await prisma.stockMovement.count({ where: { batchId: batch.id, type: "SUPPLIER_RETURN" } })).toBe(1);

    const credited = await api(app, auth, "POST", `/supplier-returns/${draft.json().data.id}/credit`, {
      note: "Credit note received",
    });
    expect(credited.statusCode).toBe(200);
    expect(credited.json().data.status).toBe("Credit Received");

    const settled = await api(app, auth, "POST", `/supplier-returns/${draft.json().data.id}/settle`);
    expect(settled.statusCode).toBe(200);
    expect(settled.json().data.status).toBe("Settled");

    const debitNote = await prisma.debitNote.findFirstOrThrow({
      where: { supplierReturnId: draft.json().data.id },
    });
    expect(debitNote.status).toBe("SETTLED");
    expect(debitNote.amount.toString()).toBe("300");
    expect(medicine.id).toBeTruthy();
  });

  it("rejects returns that exceed the batch balance or belong to another supplier", async () => {
    const { supplier, batch } = await setupStock(2);
    const other = await createSupplier("Other Supplier");

    const tooMany = await api(app, auth, "POST", "/supplier-returns", {
      supplierId: supplier.id,
      reason: "EXPIRED",
      items: [{ batchId: batch.id, quantity: 5 }],
    });
    expect(tooMany.statusCode).toBe(400);

    const wrongSupplier = await api(app, auth, "POST", "/supplier-returns", {
      supplierId: other.id,
      reason: "EXPIRED",
      items: [{ batchId: batch.id, quantity: 1 }],
    });
    expect(wrongSupplier.statusCode).toBe(400);
    expect(await prisma.supplierReturn.count()).toBe(0);
  });
});
