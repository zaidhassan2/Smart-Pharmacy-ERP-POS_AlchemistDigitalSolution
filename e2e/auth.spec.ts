import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD } from "../playwright.config";
import { loginAdmin, openLogin } from "./helpers";

test.describe("authentication guard", () => {
  test("unauthenticated visitors see the public site, never the ERP", async ({ page }) => {
    await page.goto("/");
    // Public landing content is visible.
    await expect(page.getByRole("button", { name: "Sign In" }).first()).toBeVisible();
    // ERP shell markers must not be present.
    await expect(page.getByText("Good Morning,")).toHaveCount(0);
    await expect(page.getByText("Point of Sale Terminal")).toHaveCount(0);
  });

  test("ERP deep link without a session shows login, not the dashboard", async ({ page }) => {
    await page.goto("/#app/dashboard");
    await expect(page.getByRole("dialog")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("Good morning", { exact: false })).toHaveCount(0);
  });

  test("landing page CTAs open the login modal instead of entering the ERP", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    // Any "open app" style CTA must route through the auth guard.
    await expect(async () => {
      await page.getByRole("button", { name: "Enter ERP System" }).first().click();
      await expect(page.getByRole("dialog")).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout: 45_000, intervals: [1_000, 2_000, 3_000] });
    await expect(page.getByText("Good Morning,")).toHaveCount(0);
  });

  test("invalid credentials keep the user on the login screen", async ({ page }) => {
    await openLogin(page);
    await page.getByPlaceholder("admin@mediflow.pk").fill(ADMIN_EMAIL);
    await page.getByPlaceholder("••••••••••••").fill("WrongPassword!999");
    await page.getByRole("button", { name: "Sign In to Admin Portal" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByText("Good Morning,")).toHaveCount(0);
  });

  test("admin can sign in and reach the ERP dashboard", async ({ page }) => {
    await loginAdmin(page);
    await expect(page.getByText("Good Morning,")).toBeVisible();
  });

  test("forgot password flow renders and validates", async ({ page }) => {
    await openLogin(page);
    await page.getByRole("button", { name: "Forgot password?" }).click();
    await expect(page.getByText("Account Email")).toBeVisible();
    await page.getByPlaceholder("you@pharmacy.pk").fill("nobody@example.com");
    await page.getByRole("button", { name: "Send Reset Link" }).click();
    // Generic confirmation must be shown (no account enumeration). In dev the
    // backend also returns a devToken which switches the modal to the reset form.
    await expect(
      page.getByText(/reset link|if it exists|reset token/i).first(),
    ).toBeVisible({ timeout: 15_000 });
  });

  test("session persists across reload for a signed-in admin", async ({ page }) => {
    await loginAdmin(page);
    await page.reload();
    // The session cookie survives; deep-linking back into the ERP must not
    // demand a second login.
    await page.goto("/#app/dashboard");
    await page.waitForTimeout(1500);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText("Good Morning,")).toBeVisible({
      timeout: 30_000,
    });
  });
});
