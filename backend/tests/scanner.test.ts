import type { FastifyInstance } from "fastify";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { api, loginAdmin, loginCashier, makeApp } from "./helpers/app.js";
import {
  createAdmin,
  createCashier,
  createCategory,
  createMedicine,
  createSupplier,
  payload,
  resetDatabase,
} from "./helpers/db.js";
import { addDaysToDateOnly, todayInTimeZone } from "../src/lib/dates.js";

let app: FastifyInstance;
let categoryId: string;

const GTIN = "98898765432106";
const GS1_PAYLOAD = `01${GTIN}\x1d10LOT-001\x1d17300101`;
const EXPIRY = addDaysToDateOnly(todayInTimeZone("Asia/Karachi"), 365)
  .toISOString()
  .slice(0, 10);

beforeAll(async () => {
  await resetDatabase();
  await createAdmin();
  await createCashier();
  categoryId = (await createCategory()).id;
  app = await makeApp();
});

afterAll(async () => {
  await app.close();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("scanner authorization", () => {
  it("rejects unauthenticated lookup", async () => {
    const response = await api(app, null, "POST", "/scanner/lookup", { payload: GS1_PAYLOAD });
    expect(response.statusCode).toBe(401);
  });

  it("rejects cashier (no inventory.scan permission)", async () => {
    const cashier = await loginCashier(app);
    const response = await api(app, cashier, "POST", "/scanner/lookup", { payload: GS1_PAYLOAD });
    expect(response.statusCode).toBe(403);
  });

  it("rejects cashier confirm", async () => {
    const cashier = await loginCashier(app);
    const response = await api(app, cashier, "POST", "/scanner/confirm", {
      medicineId: crypto.randomUUID(),
      batch: { batchNumber: "X", expiryDate: EXPIRY, quantity: 1, purchasePrice: 1, mrp: 2 },
    });
    expect(response.statusCode).toBe(403);
  });
});

describe("scanner lookup", () => {
  it("identifies an existing medicine by GTIN", async () => {
    const admin = await loginAdmin(app);
    const existing = await createMedicine({ categoryId, barcode: `BC-${Date.now()}` });
    await prisma.medicine.update({ where: { id: existing.id }, data: { gtin: GTIN } });

    const response = await api(app, admin, "POST", "/scanner/lookup", {
      symbology: "DATA_MATRIX",
      payload: GS1_PAYLOAD,
    });
    expect(response.statusCode).toBe(200);
    const data = payload<{
      scanEventId: string;
      parsed: { gtin?: string; batch?: string; expiryDate?: { iso: string } };
      match: { type: string; medicine?: { id: string } };
    }>(response);
    expect(data.parsed.gtin).toBe(GTIN);
    expect(data.parsed.batch).toBe("LOT-001");
    expect(data.parsed.expiryDate?.iso).toBe("2030-01-01");
    expect(data.match.type).toBe("existing");
    expect(data.match.medicine?.id).toBe(existing.id);

    const event = await prisma.scanEvent.findUnique({ where: { id: data.scanEventId } });
    expect(event?.status).toBe("IDENTIFIED");
    expect(event?.lookupSource).toBe("internal");
    expect(event?.matchedMedicineId).toBe(existing.id);
  });

  it("returns an external candidate when the GTIN is unknown", async () => {
    const admin = await loginAdmin(app);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            status: 1,
            product: {
              product_name: "Amoxicillin 500mg Capsules",
              generic_name: "Amoxicillin",
              brands: "Amoxil",
              ingredients_text: "Amoxicillin trihydrate",
              quantity: "21 capsules",
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      ),
    );

    const otherGtin = "12345678901231";
    const response = await api(app, admin, "POST", "/scanner/lookup", {
      payload: `01${otherGtin}\x1d17260101`,
    });
    expect(response.statusCode).toBe(200);
    const data = payload<{
      match: { type: string; product?: { name?: string; brand?: string; packSize?: string } };
    }>(response);
    expect(data.match.type).toBe("external");
    expect(data.match.product?.name).toBe("Amoxicillin 500mg Capsules");
    expect(data.match.product?.brand).toBe("Amoxil");
    expect(data.match.product?.packSize).toBe("21 capsules");
    expect(fetch).toHaveBeenCalled();
  });

  it("degrades gracefully when external providers are unreachable", async () => {
    const admin = await loginAdmin(app);
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("network down"))));
    const response = await api(app, admin, "POST", "/scanner/lookup", {
      payload: "0199999999999999",
    });
    expect(response.statusCode).toBe(200);
    const data = payload<{ match: { type: string; reason?: string } }>(response);
    expect(data.match.type).toBe("none");
  });

  it("never treats URLs or plain text as product data", async () => {
    const admin = await loginAdmin(app);
    const url = await api(app, admin, "POST", "/scanner/lookup", {
      payload: "https://example.com/medicine",
      symbology: "QR_CODE",
    });
    expect(payload<{ match: { type: string } }>(url).match.type).toBe("none");

    const text = await api(app, admin, "POST", "/scanner/lookup", {
      payload: "PANADOL 500MG TABLETS",
    });
    expect(payload<{ match: { type: string } }>(text).match.type).toBe("none");
  });

  it("rate-limits external lookups", async () => {
    const admin = await loginAdmin(app);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ status: 0, product: null }), { status: 200 })),
    );
    // The cache from previous tests may absorb some; force unique GTINs.
    let sawRateLimit = false;
    for (let i = 0; i < 35 && !sawRateLimit; i += 1) {
      const gtin = `9999999999999${i % 10}`;
      const response = await api(app, admin, "POST", "/scanner/lookup", {
        payload: `01${gtin}`,
      });
      const data = payload<{ match: { reason?: string } }>(response);
      if (data.match.reason === "rate_limited") sawRateLimit = true;
    }
    expect(sawRateLimit).toBe(true);
  });
});

describe("scanner confirm", () => {
  it("creates a new medicine and stock batch from scan data", async () => {
    const admin = await loginAdmin(app);
    const newGtin = "55555555555555";
    const supplier = await createSupplier("Scan Supplier");

    const lookup = await api(app, admin, "POST", "/scanner/lookup", {
      payload: `01${newGtin}\x1d10SCANLOT9\x1d17270101`,
    });
    const { scanEventId } = payload<{ scanEventId: string }>(lookup);

    const response = await api(app, admin, "POST", "/scanner/confirm", {
      scanEventId,
      medicine: {
        name: "Scanned Amoxicillin 500mg",
        genericFormula: "Amoxicillin",
        categoryId,
        gtin: newGtin,
        barcode: newGtin,
        strength: "500mg",
        activeIngredient: "Amoxicillin trihydrate",
        manufacturer: "ScanPharm",
        packSize: "21 capsules",
      },
      supplierId: supplier.id,
      batch: {
        batchNumber: "SCANLOT9",
        expiryDate: EXPIRY,
        quantity: 30,
        purchasePrice: 120,
        mrp: 180,
        serialNumber: "SN-001",
      },
    });
    expect(response.statusCode).toBe(201);
    const data = payload<{
      batch: { id: string; batchNumber: string; availableQty: number };
      medicine: { id: string; name: string; gtin?: string };
    }>(response);
    expect(data.batch.batchNumber).toBe("SCANLOT9");
    expect(data.batch.availableQty).toBe(30);
    expect(data.medicine.name).toBe("Scanned Amoxicillin 500mg");

    const movement = await prisma.stockMovement.findFirst({
      where: { batchId: data.batch.id, type: "PURCHASE_RECEIPT" },
    });
    expect(movement).toBeTruthy();
    expect(movement?.referenceType).toBe("SCANNER");

    const storedBatch = await prisma.medicineBatch.findUnique({ where: { id: data.batch.id } });
    expect(storedBatch?.serialNumber).toBe("SN-001");

    const event = await prisma.scanEvent.findUnique({ where: { id: scanEventId } });
    expect(event?.status).toBe("CONFIRMED");
    expect(event?.medicineId).toBe(data.medicine.id);
    expect(event?.batchId).toBe(data.batch.id);
  });

  it("adds a batch to an existing medicine without duplicating it", async () => {
    const admin = await loginAdmin(app);
    const existing = await createMedicine({ categoryId });
    const response = await api(app, admin, "POST", "/scanner/confirm", {
      medicineId: existing.id,
      batch: {
        batchNumber: `EXIST-${Date.now()}`,
        expiryDate: EXPIRY,
        quantity: 5,
        purchasePrice: 50,
        mrp: 80,
      },
    });
    expect(response.statusCode).toBe(201);
    const count = await prisma.medicine.count({ where: { id: existing.id } });
    expect(count).toBe(1);
  });

  it("rejects duplicate barcode/GTIN with a conflict", async () => {
    const admin = await loginAdmin(app);
    const dupGtin = "77777777777777";
    const first = await api(app, admin, "POST", "/scanner/confirm", {
      medicine: {
        name: "First Med",
        genericFormula: "Ingredient A",
        categoryId,
        gtin: dupGtin,
        barcode: dupGtin,
      },
      batch: { batchNumber: "DUP-1", expiryDate: EXPIRY, quantity: 1, purchasePrice: 1, mrp: 2 },
    });
    expect(first.statusCode).toBe(201);

    const second = await api(app, admin, "POST", "/scanner/confirm", {
      medicine: {
        name: "Second Med",
        genericFormula: "Ingredient B",
        categoryId,
        gtin: dupGtin,
        barcode: dupGtin,
      },
      batch: { batchNumber: "DUP-2", expiryDate: EXPIRY, quantity: 1, purchasePrice: 1, mrp: 2 },
    });
    expect(second.statusCode).toBe(409);
    expect(second.json().error.code).toBe("CONFLICT");
  });

  it("rejects duplicate batch for the same medicine and supplier", async () => {
    const admin = await loginAdmin(app);
    const existing = await createMedicine({ categoryId });
    const batch = {
      batchNumber: "SAME-BATCH",
      expiryDate: EXPIRY,
      quantity: 2,
      purchasePrice: 10,
      mrp: 20,
    };
    const first = await api(app, admin, "POST", "/scanner/confirm", {
      medicineId: existing.id,
      batch,
    });
    expect(first.statusCode).toBe(201);
    const second = await api(app, admin, "POST", "/scanner/confirm", {
      medicineId: existing.id,
      batch,
    });
    expect(second.statusCode).toBe(409);
  });

  it("rejects expired batches and missing required fields", async () => {
    const admin = await loginAdmin(app);
    const existing = await createMedicine({ categoryId });
    const expired = await api(app, admin, "POST", "/scanner/confirm", {
      medicineId: existing.id,
      batch: {
        batchNumber: "EXP-1",
        expiryDate: "2020-01-01",
        quantity: 1,
        purchasePrice: 1,
        mrp: 2,
      },
    });
    expect(expired.statusCode).toBe(400);

    const missing = await api(app, admin, "POST", "/scanner/confirm", {
      medicineId: existing.id,
      batch: { batchNumber: "NO-EXPIRY", quantity: 1, purchasePrice: 1, mrp: 2 },
    });
    expect(missing.statusCode).toBe(400);
  });
});

describe("medicine identifiers (multi-barcode)", () => {
  it("registers extra identifiers and finds the product by alias", async () => {
    const admin = await loginAdmin(app);
    const aliasGtin = "66666666666666";
    const aliasCode = "INNER-CARTON-88";

    const confirm = await api(app, admin, "POST", "/scanner/confirm", {
      medicine: {
        name: "Multi-Pack Medicine",
        genericFormula: "Multi Ingredient",
        categoryId,
        gtin: aliasGtin,
      },
      identifiers: [{ kind: "ALIAS", value: aliasCode }],
      batch: {
        batchNumber: "MP-1",
        expiryDate: EXPIRY,
        quantity: 10,
        purchasePrice: 10,
        mrp: 15,
      },
    });
    expect(confirm.statusCode).toBe(201);

    // Lookup by the alias code (non-GTIN payload) must find the same product.
    const lookup = await api(app, admin, "POST", "/scanner/lookup", {
      payload: aliasCode,
      symbology: "CODE_128",
    });
    const data = payload<{ match: { type: string; medicine?: { name: string } } }>(lookup);
    expect(data.match.type).toBe("existing");
    expect(data.match.medicine?.name).toBe("Multi-Pack Medicine");
  });

  it("rejects an identifier already bound to another medicine", async () => {
    const admin = await loginAdmin(app);
    const shared = "SHARED-ID-1";
    const first = await api(app, admin, "POST", "/scanner/confirm", {
      medicine: {
        name: "Owner Medicine",
        genericFormula: "Owner",
        categoryId,
      },
      identifiers: [{ kind: "ALIAS", value: shared }],
      batch: { batchNumber: "OWN-1", expiryDate: EXPIRY, quantity: 1, purchasePrice: 1, mrp: 2 },
    });
    expect(first.statusCode).toBe(201);

    const second = await api(app, admin, "POST", "/scanner/confirm", {
      medicine: {
        name: "Thief Medicine",
        genericFormula: "Thief",
        categoryId,
      },
      identifiers: [{ kind: "ALIAS", value: shared }],
      batch: { batchNumber: "THIEF-1", expiryDate: EXPIRY, quantity: 1, purchasePrice: 1, mrp: 2 },
    });
    expect(second.statusCode).toBe(409);
  });
});

describe("scanner history", () => {
  it("lists recent scan events", async () => {
    const admin = await loginAdmin(app);
    const response = await api(app, admin, "GET", "/scanner/history?limit=10");
    expect(response.statusCode).toBe(200);
    const data = payload<{ events: Array<{ id: string; status: string }> }>(response);
    expect(data.events.length).toBeGreaterThan(0);
    expect(data.events.some((e) => e.status === "CONFIRMED")).toBe(true);
  });
});
