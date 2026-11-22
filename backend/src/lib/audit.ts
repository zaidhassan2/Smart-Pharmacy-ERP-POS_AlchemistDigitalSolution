import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma.js";

export interface AuditInput {
  userId?: string | null;
  action: string;
  module: string;
  entityType?: string | null;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
  correlationId?: string | null;
}

const SENSITIVE_KEYS = new Set([
  "password",
  "passwordHash",
  "currentPassword",
  "newPassword",
  "token",
  "tokenHash",
  "csrf",
  "csrfHash",
  "authorization",
  "cookie",
  "apiKey",
  "secret",
]);

/** Recursively remove credentials/secrets before anything reaches the audit trail. */
export function redact(value: unknown, depth = 0): unknown {
  if (depth > 6 || value == null) return value ?? null;
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1));
  if (value instanceof Date) return value.toISOString();
  if (Buffer.isBuffer(value)) return `[buffer ${value.length} bytes]`;
  if (typeof value === "object") {
    // Prisma Decimal instances are not JSON-serializable as plain objects.
    const candidate = value as { constructor?: { name?: string }; s?: unknown; e?: unknown; d?: unknown };
    if (candidate.constructor?.name === "Decimal" || ("s" in candidate && "e" in candidate && "d" in candidate)) {
      return String(value);
    }
    const result: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      result[key] = SENSITIVE_KEYS.has(key) ? "[REDACTED]" : redact(entry, depth + 1);
    }
    return result;
  }
  return value;
}

type Db = Prisma.TransactionClient | typeof prisma;

export async function writeAudit(input: AuditInput, db: Db = prisma): Promise<void> {
  await db.auditLog.create({
    data: {
      userId: input.userId ?? null,
      action: input.action,
      module: input.module,
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
      before: input.before === undefined ? undefined : (redact(input.before) as Prisma.InputJsonValue),
      after: input.after === undefined ? undefined : (redact(input.after) as Prisma.InputJsonValue),
      ip: input.ip ?? null,
      correlationId: input.correlationId ?? null,
    },
  });
}
