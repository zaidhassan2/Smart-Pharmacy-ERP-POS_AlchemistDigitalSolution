import { expect, test } from "@playwright/test";
import { loginCashier } from "./helpers";

test.describe("cashier workflows", () => {
  test.beforeEach(async ({ page }) => {
    await loginCashier(page);
  });

  test("cashier lands on POS terminal", async ({ page }) => {
    await expect(page.getByText("Point of Sale Terminal")).toBeVisible();
  });

  test("cashier navigation hides administrative modules", async ({ page }) => {
    await expect(page.getByRole("button", { name: "Supplier Directory" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Purchase Orders" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Operating Expenses" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Users & Roles" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Stock Adjustments" })).toHaveCount(0);
  });

  test("cashier cannot open administrative views via deep links", async ({ page }) => {
    await page.goto("/#app/suppliers");
    await page.waitForTimeout(2000);
    await expect(page.getByText("Muller & Phipps Pakistan")).toHaveCount(0);
  });

  test("cashier can view sales history", async ({ page }) => {
    await page.getByRole("button", { name: "Sales History" }).click();
    await expect(page.getByText(/Sales History & Invoicing Ledger/i)).toBeVisible({
      timeout: 20_000,
    });
  });
});
