import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { FastifyRequest } from "fastify";
import { env } from "../config/env.js";
import { errors } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  roleId: string;
  roleKey: string;
  roleName: string;
  permissions: string[];
}

export interface AuthContext {
  user: AuthUser;
  sessionId: string;
  csrfHash: string;
}

export const sha256 = (value: string): string =>
  createHash("sha256").update(value).digest("hex");

export const newOpaqueToken = (): string => randomBytes(32).toString("base64url");

export const sessionExpiry = (): Date =>
  new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);

export async function createSession(
  userId: string,
  meta: { ip?: string | null; userAgent?: string | null },
): Promise<{ token: string; csrfToken: string; expiresAt: Date; sessionId: string }> {
  const token = newOpaqueToken();
  const csrfToken = newOpaqueToken();
  const expiresAt = sessionExpiry();
  const session = await prisma.userSession.create({
    data: {
      userId,
      tokenHash: sha256(token),
      csrfHash: sha256(csrfToken),
      ip: meta.ip ?? null,
      userAgent: meta.userAgent?.slice(0, 500) ?? null,
      expiresAt,
    },
  });
  return { token, csrfToken, expiresAt, sessionId: session.id };
}

export async function revokeSession(sessionId: string): Promise<void> {
  await prisma.userSession.updateMany({
    where: { id: sessionId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeUserSessions(userId: string, exceptSessionId?: string): Promise<void> {
  await prisma.userSession.updateMany({
    where: {
      userId,
      revokedAt: null,
      ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}),
    },
    data: { revokedAt: new Date() },
  });
}

export async function resolveSession(token: string | undefined): Promise<AuthContext | null> {
  if (!token) return null;
  const session = await prisma.userSession.findUnique({
    where: { tokenHash: sha256(token) },
    include: {
      user: {
        include: {
          role: {
            include: { permissions: { include: { permission: true } } },
          },
        },
      },
    },
  });
  if (!session) return null;
  if (session.revokedAt) return null;
  if (session.expiresAt.getTime() <= Date.now()) return null;
  if (!session.user.isActive) return null;
  if (session.user.lockedUntil && session.user.lockedUntil.getTime() > Date.now()) return null;

  return {
    user: {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      roleId: session.user.roleId,
      roleKey: session.user.role.key,
      roleName: session.user.role.name,
      permissions: session.user.role.permissions.map((entry) => entry.permission.code),
    },
    sessionId: session.id,
    csrfHash: session.csrfHash,
  };
}

export function readCookie(request: FastifyRequest, name: string): string | undefined {
  return request.cookies?.[name];
}

export function assertCsrf(request: FastifyRequest, auth: AuthContext): void {
  const header = request.headers["x-csrf-token"];
  const token = Array.isArray(header) ? header[0] : header;
  if (!token) {
    throw new AppCsrfError();
  }
  const provided = Buffer.from(sha256(token), "utf8");
  const expected = Buffer.from(auth.csrfHash, "utf8");
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    throw new AppCsrfError();
  }
}

class AppCsrfError extends Error {
  readonly code = "CSRF_FAILED";
  readonly statusCode = 403;
  constructor() {
    super("Invalid or missing CSRF token");
    this.name = "AppCsrfError";
  }
}

export function requireAuth(request: FastifyRequest): AuthContext {
  if (!request.auth) throw errors.unauthenticated();
  return request.auth;
}

export function requirePermission(request: FastifyRequest, permission: string): AuthContext {
  const auth = requireAuth(request);
  if (!auth.user.permissions.includes(permission)) {
    throw errors.forbidden(`Missing permission: ${permission}`);
  }
  return auth;
}
