import { expect, type Page } from "@playwright/test";

export function uniqueEmail(prefix: string): string {
  const stamp = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${stamp}-${random}@example.com`;
}

export async function registerUser(page: Page, prefix = "e2e") {
  const email = uniqueEmail(prefix);
  const password = "LuzVerde123";

  await page.goto("/register");
  await page.getByLabel("Nombre", { exact: true }).fill("E2E");
  await page.getByLabel("Apellido").fill("Prueba");
  await page.getByLabel("Correo electrónico", { exact: true }).fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByLabel("Confirma tu contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Crear cuenta" }).click();

  await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Tu semana" })).toBeVisible();

  return { email, password };
}

export async function signOut(page: Page) {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await page.getByRole("button", { name: "Confirmar cierre de sesión" }).click();
  await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
}
