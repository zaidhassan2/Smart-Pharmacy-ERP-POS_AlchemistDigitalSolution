import "dotenv/config";
import { z } from "zod";

const boolFromString = z
  .enum(["true", "false", "1", "0"])
  .optional()
  .transform((value) => value === "true" || value === "1");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  HOST: z.string().default("127.0.0.1"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  CORS_ORIGINS: z.string().default("http://localhost:8080"),
  SESSION_COOKIE_NAME: z.string().default("mf_session"),
  CSRF_COOKIE_NAME: z.string().default("mf_csrf"),
  SESSION_TTL_HOURS: z.coerce.number().int().positive().default(12),
  COOKIE_SECURE: boolFromString,
  COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
  PUBLIC_BACKEND_URL: z.string().default("http://localhost:4000"),
  FRONTEND_URL: z.string().default("http://localhost:8080"),
  LOG_LEVEL: z.string().default("info"),
  LOG_PRETTY: boolFromString,
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_NAME: z.string().optional(),
  ADMIN_PASSWORD: z.string().optional(),
  SEED_DEMO_DATA: boolFromString,
  SEED_DEMO_CASHIER_EMAIL: z.string().optional(),
  SEED_DEMO_CASHIER_PASSWORD: z.string().optional(),
  AI_PROVIDER: z.enum(["none", "openai", "gemini"]).default("none"),
  AI_MODEL: z.string().optional(),
  AI_API_KEY: z.string().optional(),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(45_000),
  UPLOAD_DIR: z.string().default("./var/uploads"),
  MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(10 * 1024 * 1024),
  ALERT_JOB_INTERVAL_MINUTES: z.coerce.number().int().min(0).default(15),
  RESET_TOKEN_TTL_MINUTES: z.coerce.number().int().positive().default(30),
  EXPOSE_RESET_TOKEN: boolFromString,
});

export type AppEnv = z.infer<typeof envSchema>;

function loadEnv(): AppEnv {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  const env = parsed.data;
  if (env.NODE_ENV === "production" && !env.COOKIE_SECURE) {
    // Secure cookies are mandatory in production; fail closed instead of silently downgrading.
    throw new Error("COOKIE_SECURE must be true when NODE_ENV=production");
  }
  if (env.COOKIE_SAME_SITE === "none" && !env.COOKIE_SECURE) {
    throw new Error("COOKIE_SAME_SITE=none requires COOKIE_SECURE=true");
  }
  return env;
}

export const env = loadEnv();

export const isProduction = env.NODE_ENV === "production";
export const isTest = env.NODE_ENV === "test";

export const corsOrigins = env.CORS_ORIGINS.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
