import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import Fastify, { type FastifyInstance } from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import { Prisma } from "@prisma/client";
import { corsOrigins, env, isProduction, isTest } from "./config/env.js";
import { assertCsrf, resolveSession } from "./auth/session.js";
import { AppError, errors } from "./lib/errors.js";
import { prisma } from "./lib/prisma.js";
import "./plugins/auth-types.js";
import { clientIp } from "./plugins/auth-types.js";
import { authRoutes } from "./modules/auth/auth.routes.js";
import { catalogueRoutes } from "./modules/catalogue/catalogue.routes.js";
import { inventoryRoutes } from "./modules/inventory/inventory.routes.js";
import { supplierRoutes } from "./modules/suppliers/suppliers.routes.js";
import { purchaseOrderRoutes } from "./modules/purchase-orders/purchase-orders.routes.js";
import { invoiceRoutes } from "./modules/invoices/invoices.routes.js";
import { salesRoutes } from "./modules/sales/sales.routes.js";
import { customerRoutes } from "./modules/customers/customers.routes.js";
import { customerReturnRoutes } from "./modules/customer-returns/customer-returns.routes.js";
import { supplierReturnRoutes } from "./modules/supplier-returns/supplier-returns.routes.js";
import { alertRoutes } from "./modules/alerts/alerts.routes.js";
import { dashboardRoutes } from "./modules/dashboard/dashboard.routes.js";
import { reportRoutes } from "./modules/reports/reports.routes.js";
import { expenseRoutes } from "./modules/expenses/expenses.routes.js";
import { userRoutes } from "./modules/users/users.routes.js";
import { settingsRoutes } from "./modules/settings/settings.routes.js";
import { auditRoutes } from "./modules/audit/audit.routes.js";
import { scannerRoutes } from "./modules/scanner/scanner.routes.js";

export interface BuildAppOptions {
  logger?: boolean;
  enableDocs?: boolean;
  enableRateLimit?: boolean;
}

export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger:
      options.logger === false
        ? false
        : {
            level: env.LOG_LEVEL,
            redact: {
              paths: [
                "req.headers.authorization",
                "req.headers.cookie",
                "req.headers['x-csrf-token']",
                "res.headers['set-cookie']",
                "password",
                "*.password",
                "*.passwordHash",
                "*.token",
              ],
              censor: "[REDACTED]",
            },
            ...(env.LOG_PRETTY && !isProduction && !isTest
              ? { transport: { target: "pino-pretty", options: { colorize: true } } }
              : {}),
          },
    trustProxy: true,
    bodyLimit: 1024 * 1024,
    requestIdHeader: "x-request-id",
    requestIdLogLabel: "correlationId",
    disableRequestLogging: isTest,
  });

  await app.register(cookie, { secret: undefined });
  await app.register(helmet, {
    // This service only returns JSON; a CSP for HTML documents is enforced by the frontend host.
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: "same-site" },
  });
  await app.register(cors, {
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (corsOrigins.includes(origin)) return callback(null, true);
      return callback(new Error("Origin not allowed by CORS"), false);
    },
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["content-type", "x-csrf-token", "idempotency-key", "x-request-id"],
    exposedHeaders: ["x-request-id"],
    maxAge: 600,
  });

  if (options.enableRateLimit !== false) {
    await app.register(rateLimit, {
      global: true,
      max: isTest ? 100_000 : 600,
      timeWindow: "1 minute",
      keyGenerator: (request) => clientIp(request),
      errorResponseBuilder: () => ({
        success: false,
        error: {
          code: "RATE_LIMITED",
          message: "Too many requests. Please slow down and try again shortly.",
        },
      }),
    });
  }

  await app.register(multipart, {
    limits: { fileSize: env.MAX_UPLOAD_BYTES, files: 1, fields: 20 },
    throwFileSizeLimit: true,
  });

  if (options.enableDocs !== false) {
    await app.register(swagger, {
      openapi: {
        info: {
          title: "MediFlow ERP API",
          version: "1.0.0",
          description:
            "Pharmacy management, procurement, FEFO point of sale, returns, alerts and reporting API. " +
            "Session authentication uses an HttpOnly cookie plus an X-CSRF-Token header for mutating requests.",
        },
        servers: [{ url: `${env.PUBLIC_BACKEND_URL}/api/v1` }],
        components: {
          securitySchemes: {
            sessionCookie: { type: "apiKey", in: "cookie", name: env.SESSION_COOKIE_NAME },
          },
        },
        tags: [
          { name: "auth" },
          { name: "dashboard" },
          { name: "categories" },
          { name: "medicines" },
          { name: "inventory" },
          { name: "suppliers" },
          { name: "purchase-orders" },
          { name: "invoices" },
          { name: "pos" },
          { name: "sales" },
          { name: "customers" },
          { name: "customer-returns" },
          { name: "supplier-returns" },
          { name: "alerts" },
          { name: "reports" },
          { name: "expenses" },
          { name: "users" },
          { name: "settings" },
          { name: "audit" },
        ],
      },
    });
    await app.register(swaggerUi, { routePrefix: "/docs" });
  }

  app.addHook("onRequest", async (request, reply) => {
    request.auth = null;
    request.correlationId = String(request.id);
    reply.header("x-request-id", request.correlationId);

    const method = request.method.toUpperCase();
    if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
      const origin = request.headers.origin;
      if (origin && !corsOrigins.includes(origin)) {
        throw errors.forbidden("Request origin is not allowed");
      }
    }
  });

  // Default-deny authentication. Routes must opt out explicitly with config.public.
  app.addHook("preHandler", async (request) => {
    const config = request.routeOptions?.config ?? {};
    if (config.public) return;

    const token = request.cookies?.[env.SESSION_COOKIE_NAME];
    const auth = await resolveSession(token);
    if (!auth) throw errors.unauthenticated();
    request.auth = auth;

    const method = request.method.toUpperCase();
    if (["POST", "PUT", "PATCH", "DELETE"].includes(method) && !config.skipCsrf) {
      assertCsrf(request, auth);
    }
  });

  app.setErrorHandler((error, request, reply) => {
    const correlationId = request.correlationId;

    if (error instanceof AppError) {
      if (error.statusCode >= 500) {
        request.log.error({ err: error, correlationId }, "application error");
      }
      return reply.status(error.statusCode).send({
        success: false,
        error: {
          code: error.code,
          message: error.message,
          ...(error.details !== undefined ? { details: error.details } : {}),
        },
        correlationId,
      });
    }

    const anyError = error as { code?: string; statusCode?: number; message?: string; validation?: unknown };

    if (anyError.code === "CSRF_FAILED") {
      return reply.status(403).send({
        success: false,
        error: { code: "CSRF_FAILED", message: "Invalid or missing CSRF token" },
        correlationId,
      });
    }

    if (anyError.code === "FST_ERR_CTP_BODY_TOO_LARGE") {
      return reply.status(413).send({
        success: false,
        error: { code: "FILE_TOO_LARGE", message: "Request body is too large" },
        correlationId,
      });
    }

    if (anyError.validation) {
      return reply.status(400).send({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Request validation failed",
          details: anyError.validation,
        },
        correlationId,
      });
    }

    if (anyError.statusCode === 429) {
      return reply.status(429).send({
        success: false,
        error: { code: "RATE_LIMITED", message: "Too many requests. Please try again later." },
        correlationId,
      });
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return reply.status(409).send({
          success: false,
          error: { code: "DUPLICATE", message: "A record with these unique values already exists" },
          correlationId,
        });
      }
      if (error.code === "P2025") {
        return reply.status(404).send({
          success: false,
          error: { code: "NOT_FOUND", message: "Record not found" },
          correlationId,
        });
      }
      if (error.code === "P2003") {
        return reply.status(409).send({
          success: false,
          error: {
            code: "CONFLICT",
            message: "This record is referenced by other data and cannot be changed or removed",
          },
          correlationId,
        });
      }
      if (error.code === "P2034") {
        return reply.status(409).send({
          success: false,
          error: {
            code: "CONFLICT",
            message: "The operation conflicted with another request. Please retry.",
          },
          correlationId,
        });
      }
    }

    request.log.error({ err: error, correlationId }, "unhandled error");
    return reply.status(500).send({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: isProduction
          ? "An unexpected error occurred. Please contact support with the request id."
          : (anyError.message ?? "An unexpected error occurred"),
      },
      correlationId,
    });
  });

  app.setNotFoundHandler((request, reply) =>
    reply.status(404).send({
      success: false,
      error: { code: "NOT_FOUND", message: `Route ${request.method} ${request.url} not found` },
    }),
  );

  app.get("/", { config: { public: true } }, async () => ({
    success: true,
    data: {
      name: "MediFlow ERP API",
      version: "1.0.0",
      health: "/health",
      api: "/api/v1",
    },
  }));

  app.get("/health", { config: { public: true } }, async (_request, reply) => {
    let database = "up";
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      database = "down";
    }
    return reply.status(database === "up" ? 200 : 503).send({
      success: database === "up",
      data: { status: database === "up" ? "ok" : "degraded", database, uptime: process.uptime() },
    });
  });

  try {
    await mkdir(resolve(env.UPLOAD_DIR), { recursive: true });
  } catch (error) {
    // Serverless filesystems are read-only outside /tmp; uploads will fail
    // later with a clear error, but the rest of the API must still boot.
    app.log.warn(
      { err: error, uploadDir: env.UPLOAD_DIR },
      "upload directory is not writable",
    );
  }

  await app.register(
    async (api) => {
      await api.register(authRoutes);
      await api.register(catalogueRoutes);
      await api.register(inventoryRoutes);
      await api.register(supplierRoutes);
      await api.register(purchaseOrderRoutes);
      await api.register(invoiceRoutes);
      await api.register(salesRoutes);
      await api.register(customerRoutes);
      await api.register(customerReturnRoutes);
      await api.register(supplierReturnRoutes);
      await api.register(alertRoutes);
      await api.register(dashboardRoutes);
      await api.register(reportRoutes);
      await api.register(expenseRoutes);
      await api.register(userRoutes);
      await api.register(settingsRoutes);
      await api.register(auditRoutes);
      await api.register(scannerRoutes);
    },
    { prefix: "/api/v1" },
  );

  return app;
}
