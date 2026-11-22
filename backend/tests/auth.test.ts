import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { api, login, makeApp } from "./helpers/app.js";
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

describe("authentication", () => {
  it("signs in with HttpOnly session cookies and returns the CSRF token", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email: TEST_ADMIN.email, password: TEST_ADMIN.password },
    });
    expect(response.statusCode).toBe(200);
    const session = response.cookies.find((cookie) => cookie.name === "mf_session");
    const csrfCookie = response.cookies.find((cookie) => cookie.name === "mf_csrf");
    expect(session?.httpOnly).toBe(true);
    expect(session?.value).toBeTruthy();
    expect(csrfCookie?.value).toBeTruthy();
    expect(response.json().data.user.email).toBe(TEST_ADMIN.email);
    expect(response.json().data.csrfToken).toBeTruthy();
  });

  it("rejects unauthenticated access with 401", async () => {
    const response = await api(app, null, "GET", "/auth/me");
    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe("UNAUTHENTICATED");
  });

  it("returns the current user and permissions", async () => {
    const auth = await login(app);
    const response = await api(app, auth, "GET", "/auth/me");
    expect(response.statusCode).toBe(200);
    expect(response.json().data.user.email).toBe(TEST_ADMIN.email);
    expect(response.json().data.user.permissions).toContain("users.manage");
  });

  it("uses the same generic error for unknown accounts and bad passwords", async () => {
    const unknown = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email: "nobody@example.com", password: "Wrong!Password2026" },
    });
    const badPassword = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email: TEST_ADMIN.email, password: "Wrong!Password2026" },
    });
    expect(unknown.statusCode).toBe(401);
    expect(badPassword.statusCode).toBe(401);
    expect(unknown.json().error.message).toBe(badPassword.json().error.message);
  });

  it("locks an account after five failed attempts and allows an admin unlock", async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        payload: { email: TEST_CASHIER.email, password: "Wrong!Password2026" },
      });
      expect(response.statusCode).toBe(401);
    }
    const locked = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email: TEST_CASHIER.email, password: TEST_CASHIER.password },
    });
    expect(locked.statusCode).toBe(401);

    const user = await prisma.user.findUniqueOrThrow({ where: { email: TEST_CASHIER.email } });
    expect(user.lockedUntil).toBeTruthy();

    const admin = await login(app);
    const unlock = await api(app, admin, "POST", `/users/${user.id}/unlock`);
    expect(unlock.statusCode).toBe(200);

    const recovered = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email: TEST_CASHIER.email, password: TEST_CASHIER.password },
    });
    expect(recovered.statusCode).toBe(200);
  });

  it("requires a CSRF header for mutating requests", async () => {
    const auth = await login(app);
    const withoutCsrf = await app.inject({
      method: "POST",
      url: "/api/v1/auth/logout",
      headers: { cookie: auth.cookie },
    });
    expect(withoutCsrf.statusCode).toBe(403);
    expect(withoutCsrf.json().error.code).toBe("CSRF_FAILED");

    const withCsrf = await api(app, auth, "POST", "/auth/logout");
    expect(withCsrf.statusCode).toBe(200);
  });

  it("revokes the session on logout", async () => {
    const auth = await login(app);
    expect((await api(app, auth, "GET", "/auth/me")).statusCode).toBe(200);
    expect((await api(app, auth, "POST", "/auth/logout")).statusCode).toBe(200);
    expect((await api(app, auth, "GET", "/auth/me")).statusCode).toBe(401);
  });

  it("enforces the password policy on change", async () => {
    const auth = await login(app);
    const weak = await api(app, auth, "POST", "/auth/change-password", {
      currentPassword: TEST_ADMIN.password,
      newPassword: "short",
    });
    expect(weak.statusCode).toBe(400);

    const strong = await api(app, auth, "POST", "/auth/change-password", {
      currentPassword: TEST_ADMIN.password,
      newPassword: "New!Password2026",
    });
    expect(strong.statusCode).toBe(200);

    const oldLogin = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email: TEST_ADMIN.email, password: TEST_ADMIN.password },
    });
    expect(oldLogin.statusCode).toBe(401);

    const newLogin = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email: TEST_ADMIN.email, password: "New!Password2026" },
    });
    expect(newLogin.statusCode).toBe(200);
  });
});
