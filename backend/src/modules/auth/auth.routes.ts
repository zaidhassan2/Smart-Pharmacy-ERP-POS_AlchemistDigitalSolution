import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { env } from "../../config/env.js";
import { passwordSchema, hashPassword, verifyPassword } from "../../auth/password.js";
import {
  assertCsrf,
  createSession,
  readCookie,
  resolveSession,
  revokeSession,
  revokeUserSessions,
  sha256,
  newOpaqueToken,
} from "../../auth/session.js";
import { writeAudit } from "../../lib/audit.js";
import { errors } from "../../lib/errors.js";
import { ok, parse } from "../../lib/http.js";
import { prisma } from "../../lib/prisma.js";
import { ensureSettings, toSettingsView } from "../../services/settings.service.js";
import { clientIp, clearSessionCookies, setSessionCookies } from "../../plugins/auth-types.js";

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

const loginSchema = z.object({
  email: z.string().email().max(320),
  password: z.string().min(1).max(200),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: passwordSchema,
});

const forgotSchema = z.object({ email: z.string().email().max(320) });

const resetSchema = z.object({
  token: z.string().min(20).max(200),
  newPassword: passwordSchema,
});

function cookieOptions() {
  return {
    sessionCookieName: env.SESSION_COOKIE_NAME,
    csrfCookieName: env.CSRF_COOKIE_NAME,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
  } as const;
}

async function publicUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { role: { include: { permissions: { include: { permission: true } } } } },
  });
  if (!user) throw errors.notFound("User");
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role.key,
    roleName: user.role.name,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt,
    permissions: user.role.permissions.map((entry) => entry.permission.code),
  };
}

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    "/auth/login",
    {
      config: { public: true, skipCsrf: true },
      schema: { tags: ["auth"], summary: "Sign in and start a server-side session" },
    },
    async (request, reply) => {
      const body = parse(loginSchema, request.body);
      const email = body.email.trim().toLowerCase();
      const user = await prisma.user.findUnique({ where: { email } });

      const genericFailure = errors.unauthenticated("Invalid email or password");

      if (!user) {
        await writeAudit({
          action: "LOGIN_FAILED",
          module: "auth",
          after: { email, reason: "unknown_account" },
          ip: clientIp(request),
          correlationId: request.correlationId,
        });
        throw genericFailure;
      }

      if (!user.isActive) {
        await writeAudit({
          userId: user.id,
          action: "LOGIN_FAILED",
          module: "auth",
          after: { reason: "account_disabled" },
          ip: clientIp(request),
          correlationId: request.correlationId,
        });
        throw genericFailure;
      }

      if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
        // Same generic response as a bad password so account state cannot be enumerated.
        throw genericFailure;
      }

      const valid = await verifyPassword(user.passwordHash, body.password);
      if (!valid) {
        const attempts = user.failedLoginAttempts + 1;
        const locked = attempts >= MAX_FAILED_ATTEMPTS;
        await prisma.user.update({
          where: { id: user.id },
          data: {
            failedLoginAttempts: locked ? 0 : attempts,
            lockedUntil: locked ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null,
          },
        });
        await writeAudit({
          userId: user.id,
          action: "LOGIN_FAILED",
          module: "auth",
          after: { reason: "bad_password", attempts },
          ip: clientIp(request),
          correlationId: request.correlationId,
        });
        throw genericFailure;
      }

      await prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() },
      });

      const session = await createSession(user.id, {
        ip: clientIp(request),
        userAgent: request.headers["user-agent"] ?? null,
      });
      setSessionCookies(reply, { ...cookieOptions(), ...session });

      await writeAudit({
        userId: user.id,
        action: "LOGIN",
        module: "auth",
        entityType: "user",
        entityId: user.id,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });

      const settings = await ensureSettings();
      return ok(reply, {
        user: await publicUser(user.id),
        csrfToken: session.csrfToken,
        settings: toSettingsView(settings),
      });
    },
  );

  app.post(
    "/auth/logout",
    { schema: { tags: ["auth"], summary: "Revoke the current session" } },
    async (request, reply) => {
      if (request.auth) {
        await revokeSession(request.auth.sessionId);
        await writeAudit({
          userId: request.auth.user.id,
          action: "LOGOUT",
          module: "auth",
          ip: clientIp(request),
          correlationId: request.correlationId,
        });
      }
      clearSessionCookies(reply, env.SESSION_COOKIE_NAME, env.CSRF_COOKIE_NAME);
      return ok(reply, { loggedOut: true });
    },
  );

  app.get(
    "/auth/me",
    { schema: { tags: ["auth"], summary: "Current authenticated user" } },
    async (request, reply) => {
      if (!request.auth) throw errors.unauthenticated();
      const settings = await ensureSettings();
      return ok(reply, {
        user: await publicUser(request.auth.user.id),
        settings: toSettingsView(settings),
      });
    },
  );

  app.post(
    "/auth/refresh",
    { schema: { tags: ["auth"], summary: "Rotate the current session" } },
    async (request, reply) => {
      const auth = request.auth;
      if (!auth) throw errors.unauthenticated();
      assertCsrf(request, auth);
      const token = readCookie(request, env.SESSION_COOKIE_NAME);
      if (!token) throw errors.unauthenticated();
      const current = await resolveSession(token);
      if (!current) throw errors.unauthenticated();
      await revokeSession(current.sessionId);
      const session = await createSession(current.user.id, {
        ip: clientIp(request),
        userAgent: request.headers["user-agent"] ?? null,
      });
      setSessionCookies(reply, { ...cookieOptions(), ...session });
      return ok(reply, { refreshed: true, csrfToken: session.csrfToken });
    },
  );

  app.post(
    "/auth/change-password",
    { schema: { tags: ["auth"], summary: "Change the current user password" } },
    async (request, reply) => {
      const auth = request.auth;
      if (!auth) throw errors.unauthenticated();
      const body = parse(changePasswordSchema, request.body);
      const user = await prisma.user.findUnique({ where: { id: auth.user.id } });
      if (!user) throw errors.notFound("User");
      const valid = await verifyPassword(user.passwordHash, body.currentPassword);
      if (!valid) throw errors.unauthenticated("Current password is incorrect");
      if (await verifyPassword(user.passwordHash, body.newPassword)) {
        throw errors.validation("New password must be different from the current password");
      }
      await prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash: await hashPassword(body.newPassword),
          passwordChangedAt: new Date(),
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      });
      // Every other session is invalidated after a credential change.
      await revokeUserSessions(user.id, auth.sessionId);
      await writeAudit({
        userId: user.id,
        action: "PASSWORD_CHANGED",
        module: "auth",
        entityType: "user",
        entityId: user.id,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return ok(reply, { changed: true });
    },
  );

  app.post(
    "/auth/forgot-password",
    {
      config: { public: true, skipCsrf: true },
      schema: { tags: ["auth"], summary: "Request a password reset token" },
    },
    async (request, reply) => {
      const body = parse(forgotSchema, request.body);
      const email = body.email.trim().toLowerCase();
      const user = await prisma.user.findUnique({ where: { email } });
      let token: string | undefined;
      if (user?.isActive) {
        token = newOpaqueToken();
        await prisma.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash: sha256(token),
            expiresAt: new Date(Date.now() + env.RESET_TOKEN_TTL_MINUTES * 60_000),
          },
        });
        const link = `${env.FRONTEND_URL}/reset-password?token=${token}`;
        // Never log the reset token outside development.
        if (env.NODE_ENV !== "production") {
          app.log.info({ email, link }, "Password reset requested (development delivery)");
        } else {
          app.log.info({ email }, "Password reset requested");
        }
        await writeAudit({
          userId: user.id,
          action: "PASSWORD_RESET_REQUESTED",
          module: "auth",
          entityType: "user",
          entityId: user.id,
          ip: clientIp(request),
          correlationId: request.correlationId,
        });
      }
      // Always the same response so accounts cannot be enumerated.
      return ok(reply, {
        message: "If an account exists for that address, a reset link has been generated.",
        ...(env.EXPOSE_RESET_TOKEN || env.NODE_ENV !== "production" ? { devToken: token } : {}),
      });
    },
  );

  app.post(
    "/auth/reset-password",
    {
      config: { public: true, skipCsrf: true },
      schema: { tags: ["auth"], summary: "Complete a password reset" },
    },
    async (request, reply) => {
      const body = parse(resetSchema, request.body);
      const record = await prisma.passwordResetToken.findUnique({
        where: { tokenHash: sha256(body.token) },
        include: { user: true },
      });
      if (!record || record.usedAt || record.expiresAt.getTime() <= Date.now()) {
        throw errors.validation("This reset token is invalid or has expired");
      }
      if (!record.user.isActive) throw errors.forbidden("This account is deactivated");
      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: record.userId },
          data: {
            passwordHash: await hashPassword(body.newPassword),
            passwordChangedAt: new Date(),
            failedLoginAttempts: 0,
            lockedUntil: null,
          },
        });
        await tx.passwordResetToken.update({
          where: { id: record.id },
          data: { usedAt: new Date() },
        });
        await tx.userSession.updateMany({
          where: { userId: record.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      });
      await writeAudit({
        userId: record.userId,
        action: "PASSWORD_RESET",
        module: "auth",
        entityType: "user",
        entityId: record.userId,
        ip: clientIp(request),
        correlationId: request.correlationId,
      });
      return ok(reply, { reset: true });
    },
  );
}
