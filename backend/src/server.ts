import { buildApp } from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./lib/prisma.js";
import { evaluateAlerts } from "./services/alerts.service.js";

async function main(): Promise<void> {
  const app = await buildApp();
  let shuttingDown = false;

  const alertTimer =
    env.ALERT_JOB_INTERVAL_MINUTES > 0
      ? setInterval(
          () => {
            void evaluateAlerts()
              .then((result) => {
                if (result.created || result.reopened || result.resolved) {
                  app.log.info(result, "alert evaluation completed");
                }
              })
              .catch((error: unknown) => {
                app.log.error({ err: error }, "alert evaluation failed");
              });
          },
          env.ALERT_JOB_INTERVAL_MINUTES * 60_000,
        )
      : null;
  alertTimer?.unref();

  const idempotencyTimer = setInterval(
    () => {
      void prisma.idempotencyKey
        .deleteMany({ where: { expiresAt: { lt: new Date() } } })
        .catch((error: unknown) => {
          app.log.error({ err: error }, "idempotency cleanup failed");
        });
    },
    60 * 60_000,
  );
  idempotencyTimer.unref();

  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    app.log.info({ signal }, "shutting down");
    if (alertTimer) clearInterval(alertTimer);
    clearInterval(idempotencyTimer);
    try {
      await app.close();
      await prisma.$disconnect();
      process.exit(0);
    } catch (error) {
      app.log.error({ err: error }, "graceful shutdown failed");
      process.exit(1);
    }
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  try {
    await app.listen({ port: env.PORT, host: env.HOST });
    app.log.info(
      { port: env.PORT, host: env.HOST, docs: `${env.PUBLIC_BACKEND_URL}/docs` },
      "MediFlow API listening",
    );
    // Prime alert state on boot so the dashboard is accurate before the first interval.
    if (env.ALERT_JOB_INTERVAL_MINUTES > 0) {
      void evaluateAlerts().catch((error: unknown) => {
        app.log.error({ err: error }, "initial alert evaluation failed");
      });
    }
  } catch (error) {
    app.log.error({ err: error }, "failed to start server");
    await prisma.$disconnect();
    process.exit(1);
  }
}

void main();
