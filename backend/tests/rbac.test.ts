import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { api, login, loginAdmin, loginCashier, makeApp } from "./helpers/app.js";
import { createAdmin, createCashier, resetDatabase } from "./helpers/db.js";
import { TEST_ADMIN, TEST_CASHIER } from "./test-env.js";

let app: FastifyInstance;

beforeAll(async () => {
  await resetDatabase();
  await createAdmin();
  await createCashier();
  app = await makeApp();
});

afterAll(async () => {
  await app.close();
});

describe("role based access control", () => {
  it("denies administrative endpoints to a cashier with 403", async () => {
    const cashier = await loginCashier(app);
    for (const path of [
      "/users",
      "/users/roles",
      "/settings",
      "/audit-logs",
      "/expenses",
      "/expenses/categories",
      "/expenses/summary",
    ]) {
      const response = await api(app, cashier, "GET", path);
      expect(response.statusCode, path).toBe(403);
      expect(response.json().error.code).toBe("FORBIDDEN");
    }
    const adjust = await api(app, cashier, "POST", "/inventory/adjustments", {
      batchId: crypto.randomUUID(),
      kind: "DAMAGE",
      quantity: 1,
      reason: "unauthorized write-off",
    });
    expect(adjust.statusCode).toBe(403);
    const createUser = await api(app, cashier, "POST", "/users", {
      name: "Escalation Attempt",
      email: "escalation@test.local",
      password: "Escalate!Password2026",
      roleKey: "ADMIN_PHARMACIST",
    });
    expect(createUser.statusCode).toBe(403);
  });

  it("allows the cashier to use POS and customer endpoints", async () => {
    const cashier = await loginCashier(app);
    expect((await api(app, cashier, "GET", "/pos/products")).statusCode).toBe(200);
    expect((await api(app, cashier, "GET", "/customers")).statusCode).toBe(200);
    expect((await api(app, cashier, "GET", "/sales")).statusCode).toBe(200);
  });

  it("gives administrators access to every administrative endpoint", async () => {
    const admin = await loginAdmin(app);
    for (const path of ["/users", "/users/roles", "/settings", "/audit-logs"]) {
      const response = await api(app, admin, "GET", path);
      expect(response.statusCode, path).toBe(200);
    }
  });

  it("revokes access immediately when an account is deactivated", async () => {
    const cashier = await loginCashier(app);
    const admin = await loginAdmin(app);
    const user = await prisma.user.findUniqueOrThrow({ where: { email: TEST_CASHIER.email } });
    const update = await api(app, admin, "PATCH", `/users/${user.id}`, { isActive: false });
    expect(update.statusCode).toBe(200);
    expect((await api(app, cashier, "GET", "/auth/me")).statusCode).toBe(401);
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/auth/login",
          payload: { email: TEST_CASHIER.email, password: TEST_CASHIER.password },
        })
      ).statusCode,
    ).toBe(401);

    await api(app, admin, "PATCH", `/users/${user.id}`, { isActive: true });
  });

  it("prevents deactivating the last administrator", async () => {
    const admin = await loginAdmin(app);
    const user = await prisma.user.findUniqueOrThrow({ where: { email: TEST_ADMIN.email } });
    const response = await api(app, admin, "PATCH", `/users/${user.id}`, { isActive: false });
    expect(response.statusCode).toBe(409);
  });

  it("rejects invalid sessions and unknown routes cleanly", async () => {
    const invalid = await api(
      app,
      { cookie: "mf_session=not-a-real-token", csrf: "x", user: { id: "", name: "", email: "", role: "", permissions: [] } },
      "GET",
      "/dashboard/overview",
    );
    expect(invalid.statusCode).toBe(401);

    const admin = await login(app, TEST_ADMIN.email, TEST_ADMIN.password);
    const missing = await api(app, admin, "GET", "/does-not-exist");
    expect(missing.statusCode).toBe(404);
  });
});
