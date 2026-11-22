import { createHash } from "node:crypto";
import { errors } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";

export function hashRequest(payload: unknown): string {
  return createHash("sha256").update(JSON.stringify(payload ?? null)).digest("hex");
}

export interface StoredResponse<T = unknown> {
  statusCode: number;
  response: T;
}

/** Look up a previously completed idempotent request. */
export async function findIdempotentResponse<T = unknown>(
  scope: string,
  key: string,
  requestHash: string,
): Promise<StoredResponse<T> | null> {
  const record = await prisma.idempotencyKey.findUnique({
    where: { scope_key: { scope, key } },
  });
  if (!record) return null;
  if (record.requestHash !== requestHash) {
    throw errors.conflict(
      "This idempotency key was already used with a different request payload",
    );
  }
  if (record.statusCode == null || record.response == null) {
    throw errors.conflict("A request with this idempotency key is still being processed");
  }
  return { statusCode: record.statusCode, response: record.response as T };
}

/**
 * Reserve the idempotency key inside the caller's transaction. The unique constraint
 * guarantees only one concurrent request can proceed.
 */
export async function reserveIdempotencyKey(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  scope: string,
  key: string,
  requestHash: string,
): Promise<void> {
  await tx.idempotencyKey.create({
    data: {
      scope,
      key,
      requestHash,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });
}

export async function storeIdempotentResponse(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  scope: string,
  key: string,
  statusCode: number,
  response: unknown,
): Promise<void> {
  await tx.idempotencyKey.update({
    where: { scope_key: { scope, key } },
    data: { statusCode, response: response as never },
  });
}

export function idempotencyKeyFrom(header: string | string[] | undefined): string | null {
  const value = Array.isArray(header) ? header[0] : header;
  if (!value) return null;
  const trimmed = value.trim();
  if (trimmed.length < 8 || trimmed.length > 200) {
    throw errors.validation("Idempotency-Key header must be between 8 and 200 characters");
  }
  return trimmed;
}
