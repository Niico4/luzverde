import { expect, test } from "@playwright/test";
import { registerUser } from "./helpers";

test("creates received and future incomes", async ({ page }) => {
  await registerUser(page, "income");

  await page.getByRole("button", { name: "Anotar movimiento" }).click();
  await page.getByRole("link", { name: /Nuevo ingreso/ }).click();
  await expect(page.getByRole("button", { name: "Crear registro" })).toHaveCount(0);
  await page.getByLabel("Nombre", { exact: true }).fill("Ingreso recibido E2E");
  await page.getByLabel("Monto", { exact: true }).fill("500000");
  await page.getByLabel("Ya lo recibí").check();
  await page.getByRole("button", { name: "Crear ingreso" }).click();

  await expect(page).toHaveURL(/\/incomes/, { timeout: 20_000 });
  await expect(page.getByText("Ingreso recibido E2E")).toBeVisible();
  await expect(page.getByText("Recibido").first()).toBeVisible();

  await page.goto("/incomes/new");
  await page.getByLabel("Nombre", { exact: true }).fill("Ingreso futuro E2E");
  await page.getByLabel("Monto", { exact: true }).fill("250000");
  await page.getByLabel("Fecha esperada", { exact: true }).fill("2030-12-31");
  await page.getByRole("button", { name: "Crear ingreso" }).click();

  await expect(page).toHaveURL(/\/incomes/, { timeout: 20_000 });
  await expect(page.getByText("Ingreso futuro E2E")).toBeVisible();
  await expect(page.getByText("Por recibir").first()).toBeVisible();

  await page.getByRole("link", { name: "Únicos" }).click();
  await page
    .getByRole("navigation", { name: "Estado", exact: true })
    .getByRole("link", { name: "Por recibir" })
    .click();
  await expect(page).toHaveURL(/view=por-recibir&tipo=unicos/);
  await page.getByRole("link", { name: "Ver detalle: Ingreso futuro E2E" }).click();
  await expect(page.getByRole("heading", { name: "Ingreso futuro E2E" })).toBeVisible();
  await page.getByRole("link", { name: "Volver a ingresos" }).click();
  await expect(page).toHaveURL(/view=por-recibir&tipo=unicos/);
  await page.goto("/incomes?view=recurrentes");
  await expect(page.getByRole("link", { name: "Quitar filtros" })).toBeVisible();
  await expect(page.getByText("Ingreso futuro E2E")).toHaveCount(0);
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Saldo registrado", exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Ver desglose de métricas" }).click();
  await expect(page).toHaveURL(/\/dashboard\/metrics$/);
  await expect(page.getByText("Pagos registrados", { exact: true })).toBeVisible();
});

test("ends recurrence without removing the received income", async ({ page }) => {
  await registerUser(page, "recurrence");
  await page.goto("/incomes/new");
  await page.getByLabel("Nombre", { exact: true }).fill("Serie E2E");
  await page.getByLabel("Monto", { exact: true }).fill("200000");
  await page.getByLabel(/Se repite/).check();
  await page.getByLabel("Frecuencia").selectOption("WEEKLY");
  await page.getByLabel("Ya lo recibí").check();
  await page.getByRole("button", { name: "Crear ingreso" }).click();
  await expect(page).toHaveURL(/\/incomes$/);
  await page
    .getByRole("navigation", { name: "Estado", exact: true })
    .getByRole("link", { name: "Recibidos" })
    .click();
  await expect(page).toHaveURL(/view=recibidos/);
  await expect(page.getByRole("link", { name: "Ver detalle: Serie E2E" })).toHaveCount(1);
  await page.getByRole("link", { name: "Ver detalle: Serie E2E" }).click();
  await page.getByRole("button", { name: "Terminar serie" }).click();
  await page.getByRole("button", { name: "Sí, terminar serie" }).click();
  await expect(page.getByRole("button", { name: "Terminar serie" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("Serie E2E", { exact: true })).toHaveCount(1);
  await expect(page.getByText("Ingreso recibido", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Eliminar", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Sí, eliminar ingreso" }).click();
  await expect(page).toHaveURL(/\/incomes\?view=recibidos$/);
  await expect(page.getByText("Serie E2E", { exact: true })).toHaveCount(0);
});

test("a hidden category stays on its existing income but is not offered for new incomes", async ({
  page,
}) => {
  await registerUser(page, "category");
  await page.goto("/incomes/new");
  await page.getByLabel("Nombre", { exact: true }).fill("Referencia histórica");
  await page.getByLabel("Monto", { exact: true }).fill("100");
  await page.getByLabel("Categoría", { exact: true }).selectOption({ label: "Salario" });
  await page.getByRole("button", { name: "Crear ingreso" }).click();
  await page.getByRole("link", { name: "Ver detalle: Referencia histórica" }).click();
  const detail = page.url();
  await expect(page.getByRole("heading", { name: "Referencia histórica" })).toBeVisible();
  const editUrl = await page.getByRole("link", { name: "Editar ingreso" }).getAttribute("href");
  await page.goto("/settings/categories");
  await page.getByRole("tab", { name: "Ingresos" }).click();
  const row = page.getByText("Salario", { exact: true }).locator("../..");
  await row.getByRole("button", { name: "Ocultar" }).click();
  await expect(row.getByRole("button", { name: "Mostrar" })).toBeVisible();
  await page.goto("/incomes/new");
  await expect(page.getByRole("option", { name: "Salario" })).toHaveCount(0);
  await page.goto(editUrl ?? detail);
  await expect(page.locator("#categoryId option:checked")).toHaveText("Salario");
});
