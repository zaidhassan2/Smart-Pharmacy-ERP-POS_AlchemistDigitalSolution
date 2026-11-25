import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { api, loginAdmin, loginCashier, makeApp, type TestAuth } from "./helpers/app.js";
import { createAdmin, createCashier, resetDatabase } from "./helpers/db.js";
import { TODAY } from "./helpers/db.js";

const TODAY_KEY = TODAY.toISOString().slice(0, 10);
const RANGE = `from=${TODAY_KEY}&to=${TODAY_KEY}`;

let app: FastifyInstance;
let admin: TestAuth;

beforeAll(async () => {
  await resetDatabase();
  await createAdmin();
  await createCashier();
  app = await makeApp();
  admin = await loginAdmin(app);
});

beforeEach(async () => {
  await prisma.expense.deleteMany();
  await prisma.expenseCategory.deleteMany();
});

afterAll(async () => {
  await app.close();
});

async function createCategory(name = "Rent") {
  const response = await api(app, admin, "POST", "/expenses/categories", { name });
  expect(response.statusCode).toBe(201);
  return response.json().data;
}

describe("expense categories", () => {
  it("creates, lists and rejects duplicate categories", async () => {
    const category = await createCategory("Utilities");
    expect(category.name).toBe("Utilities");

    const list = await api(app, admin, "GET", "/expenses/categories");
    expect(list.statusCode).toBe(200);
    expect(list.json().data.map((entry: { name: string }) => entry.name)).toContain("Utilities");

    const duplicate = await api(app, admin, "POST", "/expenses/categories", {
      name: "utilities",
    });
    expect(duplicate.statusCode).toBe(409);
  });

  it("denies expense endpoints to cashiers", async () => {
    const cashier = await loginCashier(app);
    for (const [method, path] of [
      ["GET", "/expenses"],
      ["GET", "/expenses/categories"],
      ["GET", "/expenses/summary"],
    ] as const) {
      const response = await api(app, cashier, method, path);
      expect(response.statusCode, path).toBe(403);
    }
    const create = await api(app, cashier, "POST", "/expenses", {
      categoryId: crypto.randomUUID(),
      amount: 100,
      expenseDate: TODAY_KEY,
      description: "Unauthorized expense",
    });
    expect(create.statusCode).toBe(403);
  });
});

describe("expense records", () => {
  it("records, lists, updates and deletes expenses", async () => {
    const category = await createCategory("Salaries");

    const created = await api(app, admin, "POST", "/expenses", {
      categoryId: category.id,
      amount: 12500.5,
      expenseDate: TODAY_KEY,
      description: "Monthly pharmacist salary",
      paymentMethod: "BANK_TRANSFER",
      reference: "PAY-1001",
    });
    expect(created.statusCode).toBe(201);
    const expense = created.json().data;
    expect(expense.amount).toBe(12500.5);
    expect(expense.categoryName).toBe("Salaries");
    expect(expense.createdBy).toBeTruthy();

    const list = await api(app, admin, "GET", `/expenses?${RANGE}`);
    expect(list.statusCode).toBe(200);
    expect(list.json().data).toHaveLength(1);
    expect(list.json().meta.totalAmount).toBe(12500.5);

    const updated = await api(app, admin, "PATCH", `/expenses/${expense.id}`, {
      amount: 13000,
      description: "Monthly pharmacist salary (adjusted)",
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json().data.amount).toBe(13000);

    const summary = await api(app, admin, "GET", `/expenses/summary?${RANGE}`);
    expect(summary.statusCode).toBe(200);
    expect(summary.json().data.total).toBe(13000);
    expect(summary.json().data.byCategory[0].categoryName).toBe("Salaries");

    const removed = await api(app, admin, "DELETE", `/expenses/${expense.id}`);
    expect(removed.statusCode).toBe(200);
    const after = await api(app, admin, "GET", "/expenses");
    expect(after.json().data).toHaveLength(0);
  });

  it("validates required fields and active categories", async () => {
    const category = await createCategory("Rent");
    await api(app, admin, "PATCH", `/expenses/categories/${category.id}`, { isActive: false });

    const archived = await api(app, admin, "POST", "/expenses", {
      categoryId: category.id,
      amount: 50000,
      expenseDate: TODAY_KEY,
      description: "Shop rent",
    });
    expect(archived.statusCode).toBe(400);

    const badDate = await api(app, admin, "POST", "/expenses", {
      categoryId: crypto.randomUUID(),
      amount: 100,
      expenseDate: "25/11/2026",
      description: "Bad date",
    });
    expect(badDate.statusCode).toBe(400);

    const missing = await api(app, admin, "POST", "/expenses", {
      amount: 100,
      expenseDate: TODAY_KEY,
    });
    expect(missing.statusCode).toBe(400);
  });

  it("flows into the profit-and-loss report as operating profit", async () => {
    const category = await createCategory("Utilities");
    const recorded = await api(app, admin, "POST", "/expenses", {
      categoryId: category.id,
      amount: 2000,
      expenseDate: TODAY_KEY,
      description: "Electricity bill",
    });
    expect(recorded.statusCode).toBe(201);

    const pnl = await api(app, admin, "GET", `/reports/profit-loss?${RANGE}`);
    expect(pnl.statusCode).toBe(200);
    const data = pnl.json().data;
    expect(data.operatingExpenses.value).toBe(2000);
    expect(data.operatingProfit).toBe(
      Math.round((data.grossProfit - 2000) * 100) / 100,
    );
    expect(data.netProfit).toBeNull();
  });
});
