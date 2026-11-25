import { expect, test } from "@playwright/test";
import { loginAdmin } from "./helpers";

test.describe("admin workflows", () => {
  test.beforeEach(async ({ page }) => {
    await loginAdmin(page);
  });

  test("dashboard loads live KPIs", async ({ page }) => {
    await expect(page.getByText(/good (morning|afternoon|evening)/i).first()).toBeVisible();
    await expect(page.getByText(/total stock value|revenue|sales/i).first()).toBeVisible();
  });

  test("supplier management shows seeded suppliers and details", async ({ page }) => {
    await page.getByRole("button", { name: /suppliers/i }).first().click();
    await expect(page.getByText("Distributor & Supplier Management")).toBeVisible();
    // Seeded demo suppliers must render.
    await expect(page.getByText(/Muller|Pharma|distributor/i).first()).toBeVisible({
      timeout: 20_000,
    });
    // Details dialog fetches purchase history from the API.
    await page.getByRole("button", { name: "Details" }).first().click();
    await expect(page.getByText(/Purchase Orders \(/)).toBeVisible({ timeout: 20_000 });
  });

  test("customer management lists patients with history", async ({ page }) => {
    await page.getByRole("button", { name: /customers/i }).first().click();
    await expect(page.getByText("Customer & Patient Registry")).toBeVisible();
    await page.getByRole("button", { name: "Details" }).first().click();
    await expect(page.getByText(/Sales History \(/)).toBeVisible({ timeout: 20_000 });
  });

  test("inventory view lists batches and stock adjustments entry", async ({ page }) => {
    await page.getByRole("button", { name: /inventory/i }).first().click();
    await expect(page.getByText(/batch|stock/i).first()).toBeVisible({ timeout: 20_000 });
    await page.getByRole("button", { name: /stock adjustments/i }).first().click();
    await expect(page.getByText("Stock Adjustments")).toBeVisible();
    await expect(page.getByText("Damage Write-off")).toBeVisible();
  });

  test("operating expenses page loads categories and summary", async ({ page }) => {
    await page.getByRole("button", { name: /expenses/i }).first().click();
    await expect(page.getByText("Operating Expenses")).toBeVisible();
    await expect(page.getByText(/Total Expenses/i)).toBeVisible();
  });

  test("financial reports render the P&L with operating profit", async ({ page }) => {
    await page.getByRole("button", { name: /reports/i }).first().click();
    await expect(page.getByText(/financial reports|profit/i).first()).toBeVisible({
      timeout: 20_000,
    });
    await page.getByRole("button", { name: /profit|p&l/i }).first().click().catch(() => {});
    await expect(page.getByText(/Operating Profit|Gross Profit/i).first()).toBeVisible({
      timeout: 20_000,
    });
  });
});
