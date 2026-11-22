import { PrismaClient } from "@prisma/client";
import { env, isProduction } from "../config/env.js";

declare global {
  // eslint-disable-next-line no-var
  var __mediflowPrisma: PrismaClient | undefined;
}

export const prisma =
  globalThis.__mediflowPrisma ??
  new PrismaClient({
    log: isProduction ? ["warn", "error"] : ["warn", "error"],
    datasources: { db: { url: env.DATABASE_URL } },
  });

if (!isProduction) {
  globalThis.__mediflowPrisma = prisma;
}

export type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];
