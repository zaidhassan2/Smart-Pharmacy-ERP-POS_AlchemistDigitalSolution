import { defineConfig } from "vitest/config";
import { TEST_DATABASE_URL } from "./tests/test-env.js";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["tests/**/*.test.ts"],
    fileParallelism: false,
    pool: "forks",
    poolOptions: { forks: { singleFork: true } },
    testTimeout: 30_000,
    hookTimeout: 60_000,
    globalSetup: ["./tests/global-setup.ts"],
    env: {
      NODE_ENV: "test",
      DATABASE_URL: TEST_DATABASE_URL,
      LOG_LEVEL: "silent",
      LOG_PRETTY: "false",
      COOKIE_SECURE: "false",
      COOKIE_SAME_SITE: "lax",
      SESSION_COOKIE_NAME: "mf_session",
      CSRF_COOKIE_NAME: "mf_csrf",
      SESSION_TTL_HOURS: "12",
      ALERT_JOB_INTERVAL_MINUTES: "0",
      UPLOAD_DIR: "./var/test-uploads",
      MAX_UPLOAD_BYTES: "10485760",
      PUBLIC_BACKEND_URL: "http://localhost:4000",
      FRONTEND_URL: "http://localhost:8080",
      CORS_ORIGINS: "http://localhost:8080",
      AI_PROVIDER: "none",
      ADMIN_EMAIL: "admin@test.local",
      ADMIN_PASSWORD: "Test!Password2026",
      EXPOSE_RESET_TOKEN: "true",
    },
  },
});
