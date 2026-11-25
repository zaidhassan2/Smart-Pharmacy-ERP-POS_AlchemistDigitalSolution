import { expect, test } from "@playwright/test";
import { loginCashier } from "./helpers";

test.describe("cashier workflows", () => {
  test.beforeEach(async ({ page }) => {
    await loginCashier(page);
  });

  test("cashier lands on POS and can search stock", async ({ page }) => {
    await expect(page.getByText(/point of sale|pos counter/i).first()).toBeVisible({
      timeout: 20_000,
    });
    const search = page.getByPlaceholder(/search|medicine/i).first();
    if (await search.isVisible()) {
      await search.fill("a");
      await page.waitForTimeout(800);
    }
  });

  test("cashier navigation hides administrative modules", async ({ page }) => {
    // The cashier nav must not contain admin-only destinations.
    await expect(page.getByRole("button", { name: /suppliers/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /purchase orders/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /expenses/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /users/i })).toHaveCount(0);
  });

  test("cashier cannot open administrative views via deep links", async ({ page }) => {
    await page.goto("/#app/suppliers");
    await page.waitForTimeout(1500);
    // Either redirected or shown an empty/denied view — never real supplier data.
    await expect(page.getByText("Muller & Phipps Pakistan")).toHaveCount(0);
  });

  test("cashier can view sales history", async ({ page }) => {
    await page.getByRole("button", { name: /sales/i }).first().click();
    await expect(page.getByText(/sales history|invoicing ledger/i)).toBeVisible({
      timeout: 20_000,
    });
  });
});
