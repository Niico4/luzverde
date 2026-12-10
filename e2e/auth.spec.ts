import { expect, test } from "@playwright/test";
import { registerUser, signOut } from "./helpers";

test("unauthenticated visitors are redirected to login", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});

test("register, sign out and sign back in", async ({ page }) => {
  const { email, password } = await registerUser(page, "auth");

  await signOut(page);

  await page.getByLabel("Correo electrónico", { exact: true }).fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();

  await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Tu semana" })).toBeVisible();
});
