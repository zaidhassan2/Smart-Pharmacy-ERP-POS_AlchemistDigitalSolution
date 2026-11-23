import type { FastifyReply } from "fastify";
import type { z } from "zod";
import { errors } from "./errors.js";

export function parse<T extends z.ZodTypeAny>(schema: T, value: unknown): z.infer<T> {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw errors.validation(
      "Request validation failed",
      result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    );
  }
  return result.data;
}

export function ok<T>(reply: FastifyReply, data: T, status = 200) {
  return reply.status(status).send({ success: true, data });
}

export function okPage<T>(
  reply: FastifyReply,
  data: T[],
  meta: { page: number; pageSize: number; total: number; totalPages: number },
) {
  return reply.status(200).send({ success: true, data, meta });
}

export function created<T>(reply: FastifyReply, data: T) {
  return ok(reply, data, 201);
}
