import { expect, test, type Page } from "@playwright/test";
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  CASHIER_EMAIL,
  CASHIER_PASSWORD,
} from "../playwright.config";

export async function openLogin(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Sign In" }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
}

export async function loginAdmin(page: Page) {
  await openLogin(page);
  await page.getByPlaceholder("admin@mediflow.pk").fill(ADMIN_EMAIL);
  await page.getByPlaceholder("••••••••••••").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Sign In to Admin Portal" }).click();
  await expect(page.getByText("MediFlow ERP").first()).toBeVisible({ timeout: 30_000 });
}

export async function loginCashier(page: Page) {
  await openLogin(page);
  await page.getByRole("tab", { name: /Cashier POS/i }).click();
  await page.getByPlaceholder("CASHIER-01").fill(CASHIER_EMAIL);
  await page.getByPlaceholder("Account password").fill(CASHIER_PASSWORD);
  await page.getByRole("button", { name: "Open POS Counter Terminal" }).click();
  await expect(page.getByText("MediFlow ERP").first()).toBeVisible({ timeout: 30_000 });
}
