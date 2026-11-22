import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { api, loginAdmin, makeApp, type TestAuth } from "./helpers/app.js";
import {
  createAdmin,
  createCategory,
  createMedicine,
  createSupplier,
  resetDatabase,
} from "./helpers/db.js";

let app: FastifyInstance;
let auth: TestAuth;
let supplierId: string;
let medicineId: string;

beforeAll(async () => {
  await resetDatabase();
  await createAdmin();
  app = await makeApp();
  auth = await loginAdmin(app);
});

beforeEach(async () => {
  await prisma.purchaseOrderReceiptItem.deleteMany();
  await prisma.purchaseOrderReceipt.deleteMany();
  await prisma.purchaseOrderItem.deleteMany();
  await prisma.purchaseOrder.deleteMany();
  await prisma.stockMovement.deleteMany();
  await prisma.medicineBatch.deleteMany();
  await prisma.medicine.deleteMany();
  await prisma.supplier.deleteMany();
  const category = await createCategory();
  const supplier = await createSupplier();
  supplierId = supplier.id;
  const medicine = await createMedicine({ categoryId: category.id });
  medicineId = medicine.id;
});

afterAll(async () => {
  await app.close();
});

async function createOrder(submit = true) {
  const response = await api(app, auth, "POST", "/purchase-orders", {
    supplierId,
    submit,
    notes: "Test order",
    items: [{ medicineId, orderedQty: 10, unitPrice: 100 }],
  });
  expect(response.statusCode).toBe(201);
  return response.json().data;
}

describe("purchase order receiving", () => {
  it("creates and submits a purchase order with server-side totals", async () => {
    const order = await createOrder(true);
    expect(order.status).toBe("Ordered");
    expect(order.totalAmount).toBe(1000);
    expect(order.items[0].orderedQty).toBe(10);
    expect(order.poNumber).toMatch(/^PO-\d{4}-\d{6}$/);
  });

  it("receives partially, tracks outstanding quantity, and completes after full receipt", async () => {
    const order = await createOrder(true);
    const item = order.items[0];

    const partial = await api(app, auth, "POST", `/purchase-orders/${order.id}/receipts`, {
      items: [
        {
          purchaseOrderItemId: item.id,
          quantity: 4,
          batchNumber: "PO-BATCH-1",
          expiryDate: "2029-01-31",
          purchasePrice: 100,
          mrp: 150,
        },
      ],
    });
    expect(partial.statusCode).toBe(201);
    expect(partial.json().data.order.status).toBe("Partially Received");

    const batches = await prisma.medicineBatch.findMany({ where: { medicineId } });
    expect(batches).toHaveLength(1);
    expect(batches[0]?.currentQty).toBe(4);
    expect(await prisma.stockMovement.count({ where: { medicineId } })).toBe(1);

    const over = await api(app, auth, "POST", `/purchase-orders/${order.id}/receipts`, {
      items: [
        {
          purchaseOrderItemId: item.id,
          quantity: 7,
          batchNumber: "PO-BATCH-2",
          expiryDate: "2029-02-28",
        },
      ],
    });
    expect(over.statusCode).toBe(400);

    const rest = await api(app, auth, "POST", `/purchase-orders/${order.id}/receipts`, {
      items: [
        {
          purchaseOrderItemId: item.id,
          quantity: 6,
          batchNumber: "PO-BATCH-2",
          expiryDate: "2029-02-28",
        },
      ],
    });
    expect(rest.statusCode).toBe(201);
    expect(rest.json().data.order.status).toBe("Received");
    expect(rest.json().data.order.items[0].outstandingQty).toBe(0);

    const complete = await api(app, auth, "POST", `/purchase-orders/${order.id}/complete`);
    expect(complete.statusCode).toBe(200);
    expect(complete.json().data.status).toBe("Completed");
  });

  it("rejects expired receipt batches", async () => {
    const order = await createOrder(true);
    const response = await api(app, auth, "POST", `/purchase-orders/${order.id}/receipts`, {
      items: [
        {
          purchaseOrderItemId: order.items[0].id,
          quantity: 1,
          batchNumber: "EXPIRED-RECEIPT",
          expiryDate: "2020-01-01",
        },
      ],
    });
    expect(response.statusCode).toBe(400);
    expect(await prisma.medicineBatch.count()).toBe(0);
  });

  it("does not double-receive with the same idempotency key", async () => {
    const order = await createOrder(true);
    const headers = { "idempotency-key": `receipt-${Date.now()}` };
    const payload = {
      items: [
        {
          purchaseOrderItemId: order.items[0].id,
          quantity: 2,
          batchNumber: "IDEMPOTENT-BATCH",
          expiryDate: "2029-03-31",
        },
      ],
    };
    const first = await api(app, auth, "POST", `/purchase-orders/${order.id}/receipts`, payload, headers);
    const second = await api(app, auth, "POST", `/purchase-orders/${order.id}/receipts`, payload, headers);
    expect(first.statusCode).toBe(201);
    expect(second.statusCode).toBe(201);
    expect(second.json().data.order.receipts.length).toBe(first.json().data.order.receipts.length);
    expect(await prisma.medicineBatch.count()).toBe(1);
  });

  it("only allows draft orders to be edited", async () => {
    const draft = await createOrder(false);
    const update = await api(app, auth, "PATCH", `/purchase-orders/${draft.id}`, {
      items: [{ medicineId, orderedQty: 5, unitPrice: 120 }],
    });
    expect(update.statusCode).toBe(200);
    expect(update.json().data.totalAmount).toBe(600);

    await api(app, auth, "POST", `/purchase-orders/${draft.id}/submit`);
    const blocked = await api(app, auth, "PATCH", `/purchase-orders/${draft.id}`, {
      items: [{ medicineId, orderedQty: 1, unitPrice: 1 }],
    });
    expect(blocked.statusCode).toBe(409);
  });
});
