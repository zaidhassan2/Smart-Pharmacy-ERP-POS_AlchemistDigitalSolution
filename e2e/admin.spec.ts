import { expect, test } from "@playwright/test";
import { loginAdmin } from "./helpers";

test.describe("admin workflows", () => {
  test.beforeEach(async ({ page }) => {
    await loginAdmin(page);
  });

  test("dashboard loads live KPIs", async ({ page }) => {
    await expect(page.getByText("Good Morning,")).toBeVisible();
  });

  test("supplier management shows seeded suppliers and details", async ({ page }) => {
    await page.getByRole("button", { name: "Supplier Directory" }).click();
    await expect(page.getByText("Distributor & Supplier Management")).toBeVisible();
    await expect(page.getByText("Muller & Phipps Pakistan")).toBeVisible({ timeout: 20_000 });
    // Details dialog fetches purchase history from the API.
    await page.getByRole("button", { name: "Details" }).first().click();
    await expect(page.getByText(/Purchase Orders \(/)).toBeVisible({ timeout: 20_000 });
  });

  test("customer management lists patients with history", async ({ page }) => {
    await page.getByRole("button", { name: "Patient Registry" }).click();
    await expect(page.getByText("Customer & Patient Registry")).toBeVisible();
    await page.getByRole("button", { name: "Details" }).first().click();
    await expect(page.getByText(/Sales History \(/)).toBeVisible({ timeout: 20_000 });
  });

  test("inventory view lists batches and stock adjustments entry", async ({ page }) => {
    await page.getByRole("button", { name: "Medicines Catalogue" }).click();
    await page.waitForTimeout(1500);
    await page.getByRole("button", { name: "Stock Adjustments" }).click();
    await expect(page.getByText("Stock Adjustments").first()).toBeVisible();
    await expect(page.getByText("Damage Write-off")).toBeVisible();
  });

  test("operating expenses page loads categories and summary", async ({ page }) => {
    await page.getByRole("button", { name: "Operating Expenses" }).click();
    await expect(page.getByText("Operating Expenses").first()).toBeVisible();
    await expect(page.getByText(/Total Expenses/i)).toBeVisible({ timeout: 20_000 });
  });

  test("financial reports render the P&L with operating profit", async ({ page }) => {
    await page.getByRole("button", { name: "Financial Reports" }).click();
    await expect(page.getByText("Financial & Operations Analytics")).toBeVisible();
    await page.getByRole("button", { name: "Profit & Loss (P&L)" }).click();
    await expect(page.getByText("Statement of Profit and Loss")).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText("Operating Profit", { exact: true })).toBeVisible();
  });
});
