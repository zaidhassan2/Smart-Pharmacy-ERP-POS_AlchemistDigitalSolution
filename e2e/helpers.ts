import { expect, test, type Page } from "@playwright/test";
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  CASHIER_EMAIL,
  CASHIER_PASSWORD,
} from "../playwright.config";

export async function openLogin(page: Page) {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  // Hydration can lag on a cold Vite dev server — retry the click until the
  // React handlers are attached and the dialog opens.
  await expect(async () => {
    await page.getByRole("button", { name: "Sign In", exact: true }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 45_000, intervals: [1_000, 2_000, 3_000] });
}

export async function loginAdmin(page: Page) {
  await openLogin(page);
  await page.getByPlaceholder("admin@mediflow.pk").fill(ADMIN_EMAIL);
  await page.getByPlaceholder("••••••••••••").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Sign In to Admin Portal" }).click();
  await expect(page.getByText("Good Morning,")).toBeVisible({ timeout: 45_000 });
}

export async function loginCashier(page: Page) {
  await openLogin(page);
  await page.getByRole("tab", { name: /Cashier POS/i }).click();
  await page.getByPlaceholder("CASHIER-01").fill(CASHIER_EMAIL);
  await page.getByPlaceholder("Account password").fill(CASHIER_PASSWORD);
  await page.getByRole("button", { name: "Open POS Counter Terminal" }).click();
  await expect(page.getByText("Point of Sale Terminal")).toBeVisible({ timeout: 45_000 });
}
