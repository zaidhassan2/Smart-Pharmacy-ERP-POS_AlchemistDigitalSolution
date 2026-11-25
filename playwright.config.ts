import { defineConfig, devices } from "@playwright/test";

// Load backend/.env so tests can reuse the seeded admin/cashier credentials
// without committing secrets to the repository.
try {
  process.loadEnvFile("backend/.env");
} catch {
  // .env is optional; tests fall back to documented defaults below.
}

export const ADMIN_EMAIL = process.env["E2E_ADMIN_EMAIL"] ?? process.env["ADMIN_EMAIL"] ?? "admin@mediflow.local";
export const ADMIN_PASSWORD =
  process.env["E2E_ADMIN_PASSWORD"] ?? process.env["ADMIN_PASSWORD"] ?? "";
export const CASHIER_EMAIL =
  process.env["E2E_CASHIER_EMAIL"] ?? process.env["SEED_DEMO_CASHIER_EMAIL"] ?? "cashier@mediflow.local";
export const CASHIER_PASSWORD =
  process.env["E2E_CASHIER_PASSWORD"] ?? process.env["SEED_DEMO_CASHIER_PASSWORD"] ?? "";

export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  retries: process.env["CI"] ? 1 : 0,
  workers: 1,
  reporter: process.env["CI"] ? "github" : "list",
  use: {
    baseURL: "http://localhost:8080",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "npm run dev",
      cwd: "backend",
      url: "http://localhost:4000/health",
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: "npm run dev",
      url: "http://localhost:8080",
      reuseExistingServer: true,
      timeout: 120_000,
      env: {
        VITE_API_BASE_URL: "http://localhost:4000/api/v1",
      },
    },
  ],
});
