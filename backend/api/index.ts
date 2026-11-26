// @ts-nocheck - this file only wires the compiled dist/ output for Vercel;
// dist/*.js has no type declarations, so strict checking cannot apply here.
import type { IncomingMessage, ServerResponse } from "node:http";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../dist/app.js";

/**
 * Vercel serverless entrypoint.
 *
 * The compiled Fastify app (dist/) is built once per cold start and reused
 * across invocations on the same instance. Vercel preserves the original
 * request path on rewrites, so Fastify sees the real /api/v1/... URL.
 */
let appPromise: Promise<FastifyInstance> | null = null;

function getApp(): Promise<FastifyInstance> {
  appPromise ??= (async () => {
    const app = await buildApp({ enableDocs: false });
    // Outside app.listen(), routes and hooks are only wired up by ready().
    await app.ready();
    return app;
  })();
  return appPromise;
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  const app = await getApp();
  app.server.emit("request", req, res);
}
