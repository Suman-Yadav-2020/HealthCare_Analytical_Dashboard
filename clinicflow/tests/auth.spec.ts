import { test, expect } from "@playwright/test";

// Uses the fake demo doctor from prisma/seed.ts (Cardiology).
test("doctor logs in and only sees their own department", async ({ page }) => {
  await page.goto("/overview");
  await expect(page).toHaveURL(/\/login/);

  await page.getByLabel("Email").fill("doctor@clinicflow.test");
  await page.getByLabel("Password").fill("doctor123");
  await page.getByRole("button", { name: "Sign in" }).click();

  // The first sign-in on a cold `next dev` server compiles the auth code.
  await expect(page).toHaveURL(/\/overview$/, { timeout: 30_000 });
  await expect(page.getByText("Key clinic stats will go here.")).toBeVisible();

  const departments = page.getByRole("list", { name: "Departments" });
  await expect(departments.getByRole("listitem")).toHaveText(["Cardiology"]);
});
