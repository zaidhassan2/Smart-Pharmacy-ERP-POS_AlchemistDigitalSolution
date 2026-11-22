import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { api, loginAdmin, makeApp, multipartBody, type TestAuth } from "./helpers/app.js";
import {
  createAdmin,
  createCategory,
  createMedicine,
  createSupplier,
  resetDatabase,
} from "./helpers/db.js";

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from("mediflow-test-invoice"),
]);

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
  await prisma.supplierInvoiceItem.deleteMany();
  await prisma.invoiceProcessingJob.deleteMany();
  await prisma.supplierInvoice.deleteMany();
  await prisma.purchaseOrderItem.deleteMany();
  await prisma.purchaseOrder.deleteMany();
  await prisma.stockMovement.deleteMany();
  await prisma.medicineBatch.deleteMany();
  await prisma.medicine.deleteMany();
  await prisma.supplier.deleteMany();
  const category = await createCategory();
  supplierId = (await createSupplier()).id;
  medicineId = (await createMedicine({ categoryId: category.id, purchasePrice: 100, mrp: 150 })).id;
});

afterAll(async () => {
  await app.close();
});

async function upload(filename = "invoice.png", extraFields: Record<string, string> = {}) {
  const multipart = multipartBody(
    { supplierId, ...extraFields },
    { field: "file", filename, contentType: "image/png", content: PNG },
  );
  return api(
    app,
    auth,
    "POST",
    "/invoices/upload",
    multipart.payload,
    { "content-type": multipart.contentType },
  );
}

async function prepareReview(invoiceId: string, expiryDate = "2029-06-30") {
  return api(app, auth, "PATCH", `/invoices/${invoiceId}/items`, {
    supplierId,
    invoiceNumber: `SUP-${Date.now()}`,
    invoiceDate: "2026-11-01",
    items: [
      {
        medicineId,
        medicineName: "Test Paracetamol 500mg",
        batchNumber: "INV-BATCH-1",
        expiryDate,
        quantity: 10,
        unitPrice: 100,
        mrp: 150,
      },
    ],
  });
}

describe("supplier invoice processing", () => {
  it("validates file signatures and rejects duplicate documents", async () => {
    const invalid = multipartBody(
      { supplierId },
      { field: "file", filename: "fake.png", contentType: "image/png", content: Buffer.from("not an image") },
    );
    const rejected = await api(app, auth, "POST", "/invoices/upload", invalid.payload, {
      "content-type": invalid.contentType,
    });
    expect(rejected.statusCode).toBe(400);

    const first = await upload();
    expect(first.statusCode).toBe(201);
    expect(first.json().data.status).toBe("UPLOADED");

    const duplicate = await upload();
    expect(duplicate.statusCode).toBe(409);
  });

  it("requires manual review when AI is disabled, then verifies and posts stock atomically", async () => {
    const uploaded = await upload();
    const invoiceId = uploaded.json().data.id;

    const processed = await api(app, auth, "POST", `/invoices/${invoiceId}/process`);
    expect(processed.statusCode).toBe(200);
    expect(processed.json().data.warning).toMatch(/manually/);
    expect(processed.json().data.invoice.status).toBe("NEEDS_REVIEW");

    const earlyPost = await api(app, auth, "POST", `/invoices/${invoiceId}/post`);
    expect(earlyPost.statusCode).toBe(409);

    const edited = await prepareReview(invoiceId);
    expect(edited.statusCode).toBe(200);
    expect(edited.json().data.totalAmount).toBe(1000);

    const verified = await api(app, auth, "POST", `/invoices/${invoiceId}/verify`);
    expect(verified.statusCode).toBe(200);
    expect(verified.json().data.status).toBe("VERIFIED");

    const posted = await api(app, auth, "POST", `/invoices/${invoiceId}/post`);
    expect(posted.statusCode).toBe(200);
    expect(posted.json().data.status).toBe("STOCK_POSTED");

    const batch = await prisma.medicineBatch.findFirstOrThrow({ where: { medicineId } });
    expect(batch.currentQty).toBe(10);
    expect(batch.batchNumber).toBe("INV-BATCH-1");
    expect(await prisma.stockMovement.count({ where: { medicineId } })).toBe(1);

    const again = await api(app, auth, "POST", `/invoices/${invoiceId}/post`);
    expect(again.statusCode).toBe(409);

    const download = await api(app, auth, "GET", `/invoices/${invoiceId}/file`);
    expect(download.statusCode).toBe(200);
    expect(download.headers["content-type"]).toBe("image/png");
    expect(download.rawPayload.equals(PNG)).toBe(true);
  });

  it("rejects verification of an expired invoice line", async () => {
    const uploaded = await upload();
    const invoiceId = uploaded.json().data.id;
    await prepareReview(invoiceId, "2020-01-01");
    const verified = await api(app, auth, "POST", `/invoices/${invoiceId}/verify`);
    expect(verified.statusCode).toBe(400);
    expect(await prisma.medicineBatch.count()).toBe(0);
  });

  it("posts invoice stock against a purchase order and updates received quantities", async () => {
    const order = await api(app, auth, "POST", "/purchase-orders", {
      supplierId,
      submit: true,
      items: [{ medicineId, orderedQty: 10, unitPrice: 100 }],
    });
    expect(order.statusCode).toBe(201);
    const po = order.json().data;

    const uploaded = await upload("po-invoice.png", { purchaseOrderId: po.id });
    expect(uploaded.statusCode).toBe(201);
    const invoiceId = uploaded.json().data.id;

    const edited = await api(app, auth, "PATCH", `/invoices/${invoiceId}/items`, {
      supplierId,
      purchaseOrderId: po.id,
      invoiceNumber: `POINV-${Date.now()}`,
      invoiceDate: "2026-11-01",
      items: [
        {
          medicineId,
          medicineName: "Test Paracetamol 500mg",
          batchNumber: "PO-INVOICE-BATCH",
          expiryDate: "2029-07-31",
          quantity: 10,
          unitPrice: 100,
          mrp: 150,
        },
      ],
    });
    expect(edited.statusCode).toBe(200);
    expect(edited.json().data.items[0].purchaseOrderItemId).toBeTruthy();

    expect((await api(app, auth, "POST", `/invoices/${invoiceId}/verify`)).statusCode).toBe(200);
    expect((await api(app, auth, "POST", `/invoices/${invoiceId}/post`)).statusCode).toBe(200);

    const poAfter = await prisma.purchaseOrder.findUniqueOrThrow({
      where: { id: po.id },
      include: { items: true, receipts: true },
    });
    expect(poAfter.status).toBe("RECEIVED");
    expect(poAfter.items[0]?.receivedQty).toBe(10);
    expect(poAfter.receipts).toHaveLength(1);
  });
});
