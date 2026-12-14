import { expect, test } from "@playwright/test";
import { registerUser, signOut } from "./helpers";

test("creates a credit, pays its installments and closes it", async ({ page }) => {
  await registerUser(page, "credit");

  await page.goto("/credits/new");
  await page.getByLabel("Nombre", { exact: true }).fill("Crédito E2E");
  await page.getByLabel("Entidad o acreedor").fill("Banco E2E");
  await page.getByLabel("Monto del crédito", { exact: true }).fill("1200000");
  await page.getByLabel("Tasa de interés", { exact: true }).fill("0");
  await page.getByLabel("Número de cuotas", { exact: true }).fill("2");
  let releaseSubmission = () => {};
  const holdSubmission = new Promise<void>((resolve) => {
    releaseSubmission = resolve;
  });
  const submissions: string[] = [];
  await page.route("**/credits/new", async (route) => {
    if (route.request().method() === "POST") {
      submissions.push(route.request().url());
      await holdSubmission;
    }
    await route.continue();
  });
  await page.getByRole("button", { name: "Crear crédito" }).click();
  try {
    const submit = page.getByRole("button", { name: "Crear crédito" });
    await expect(submit).toBeDisabled();
    await expect(submit).toHaveAttribute("aria-busy", "true");
    await page.locator("form").evaluate((form: HTMLFormElement) => form.requestSubmit());
  } finally {
    releaseSubmission();
  }

  await expect(page).toHaveURL(/\/credits\/[0-9a-f-]+/, { timeout: 20_000 });
  expect(submissions).toHaveLength(1);
  await expect(page.getByRole("heading", { name: "Crédito E2E" })).toBeVisible();
  await expect(page.getByText("Saldo pendiente según el plan")).toBeVisible();

  for (let installment = 0; installment < 2; installment += 1) {
    await page.reload();
    await page.getByRole("button", { name: "Registrar pago" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Confirmar pago" }).click();
    // Refresh replaces the payment sheet when the confirmed installment is no longer next.
    await expect(page.getByText("Pago de cuota", { exact: true })).toHaveCount(installment + 1, {
      timeout: 20_000,
    });
  }

  await page.reload();
  await expect(page.getByText("No quedan cuotas pendientes.")).toBeVisible();
  await expect(page.getByText("Completado").first()).toBeVisible();
  await expect(page.getByText("Pagada").first()).toBeVisible();
  await expect(page.getByText("Pago de cuota")).toHaveCount(2);
});

test("registers consecutive payments with fresh balances without reloading", async ({ page }) => {
  await registerUser(page, "account");

  await page.goto("/accounts/new");
  await page.getByLabel("Nombre", { exact: true }).fill("Cuenta E2E");
  await page.getByLabel("Persona o entidad").fill("Persona E2E");
  await page.getByLabel("Monto total", { exact: true }).fill("200,99");
  await page.getByRole("button", { name: "Crear cuenta" }).click();

  await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]+/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Cuenta E2E" })).toBeVisible();

  await page.getByRole("button", { name: "Registrar pago" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const paymentAmount = page.getByLabel("Monto del pago", { exact: true });
  await expect(paymentAmount).toHaveValue("200,99");
  await paymentAmount.fill("0.005");
  await page.getByRole("button", { name: "Confirmar pago" }).click();
  await expect(page.getByText(/sin separadores de miles/)).toBeVisible();
  await paymentAmount.fill("100,49");
  await page.getByRole("button", { name: "Confirmar pago" }).click();

  await expect(page.getByText("Pago registrado correctamente.")).toBeVisible({
    timeout: 20_000,
  });
  await page.getByRole("button", { name: "Cerrar" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("main").getByText("$100,50", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Registrar pago" }).click();
  await expect(paymentAmount).toHaveValue("100,50");
  await page.getByRole("button", { name: "Confirmar pago" }).click();
  await expect(page.getByText("Cuenta pagada")).toBeVisible();
  await expect(page.getByText("$100,49", { exact: true })).toBeVisible();
  await expect(page.getByText("$100,50", { exact: true })).toBeVisible();
});

for (const { amount, receivable } of [
  { amount: "100,49", receivable: false },
  { amount: "100,50", receivable: true },
]) {
  test(`confirms ${amount} with exact cents for ${receivable ? "a collection" : "a payment"}`, async ({
    page,
  }) => {
    await registerUser(page, "cents");
    await page.goto("/accounts/new");
    if (receivable) await page.getByText("Por cobrar", { exact: true }).click();
    await page.getByLabel("Nombre", { exact: true }).fill("Cuenta con centavos");
    await page.getByLabel("Monto total", { exact: true }).fill(amount);
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]+$/);
    await page
      .getByRole("button", { name: receivable ? "Registrar cobro" : "Registrar pago" })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByLabel(receivable ? "Monto del cobro" : "Monto del pago")).toHaveValue(
      amount,
    );
    await dialog
      .getByRole("button", { name: receivable ? "Confirmar cobro" : "Confirmar pago" })
      .click();
    await expect(page.getByText(receivable ? "Cobro completado" : "Cuenta pagada")).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole("heading", {
        name: receivable ? "Historial de cobros" : "Historial de pagos",
      }),
    ).toBeVisible();
    await expect(page.getByText(`$${amount}`, { exact: true })).toBeVisible();
  });
}

test("settles a credit for the actual confirmed amount without paying each installment", async ({
  page,
}) => {
  await registerUser(page, "settlement");
  await page.goto("/credits/new");
  await page.getByLabel("Nombre", { exact: true }).fill("Liquidación E2E");
  await page.getByLabel("Monto del crédito", { exact: true }).fill("100000");
  await page.getByLabel("Tasa de interés", { exact: true }).fill("0");
  await page.getByLabel("Número de cuotas", { exact: true }).fill("2");
  await page.getByRole("button", { name: "Crear crédito" }).click();
  await expect(page).toHaveURL(/\/credits\/[0-9a-f-]+$/);

  await page.getByRole("button", { name: "Liquidar", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(/Capital pendiente:/)).toContainText("$100.000,00");
  await expect(dialog.getByText(/Total contractual:/)).toContainText("$100.000,00");
  await dialog.getByLabel("Importe efectivamente pagado").fill("90000");
  await dialog.getByRole("button", { name: "Confirmar liquidación" }).click();
  await expect(
    page.getByText("Liquidada", { exact: true }).filter({ visible: true }),
  ).toHaveCount(2);
  await page.reload();
  await expect(page.getByText(/Liquidado por \$90\.000/)).toBeVisible();
  await expect(page.getByText("Pago de cuota", { exact: true })).toHaveCount(0);
});

test("a second user cannot see the first user's data", async ({ page }) => {
  await registerUser(page, "owner");

  await page.goto("/credits/new");
  await page.getByLabel("Nombre", { exact: true }).fill("Crédito privado E2E");
  await page.getByLabel("Monto del crédito", { exact: true }).fill("100000");
  await page.getByLabel("Tasa de interés", { exact: true }).fill("0");
  await page.getByLabel("Número de cuotas", { exact: true }).fill("1");
  await page.getByRole("button", { name: "Crear crédito" }).click();
  await expect(page).toHaveURL(/\/credits\/[0-9a-f-]+/, { timeout: 20_000 });

  await signOut(page);
  await registerUser(page, "intruder");

  await page.goto("/obligations");
  await expect(page.getByText("Crédito privado E2E")).toHaveCount(0);
  await expect(page.getByText("Nada pendiente por ahora")).toBeVisible();
});

test("payment sheet respects touch targets and safe areas at supported widths", async ({
  page,
}) => {
  await registerUser(page, "sheet");
  await page.goto("/accounts/new");
  await page.getByLabel("Nombre", { exact: true }).fill("Arriendo de prueba");
  await page.getByLabel("Monto total", { exact: true }).fill("1250000,49");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]+$/);
  await page.evaluate(() => {
    document.documentElement.style.setProperty("--safe-top", "24px");
    document.documentElement.style.setProperty("--safe-bottom", "34px");
  });
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    const trigger = page.getByRole("button", { name: "Registrar pago" });
    await trigger.click();
    const dialog = page.getByRole("dialog");
    const close = dialog.getByRole("button", { name: "Cerrar", exact: true });
    await expect(close).toBeVisible();
    const target = await close.boundingBox();
    expect(target?.width).toBeGreaterThanOrEqual(44);
    expect(target?.height).toBeGreaterThanOrEqual(44);
    await expect(dialog).toHaveCSS("border-bottom-width", "34px");
    await expect(dialog.getByLabel("Monto del pago")).toHaveValue("1250000,49");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  }
});

test("weekly agenda shows actual commitments, keeps overdue items across weeks and links to details", async ({
  page,
}) => {
  await registerUser(page, "agenda");
  await expect(page.getByRole("heading", { name: "Día sin movimientos" })).toBeVisible();
  const today = new URL(
    (await page
      .locator('nav[aria-label="Elegir fecha"] [aria-current=page]')
      .getAttribute("href")) ?? "",
    page.url(),
  ).searchParams.get("fecha");
  if (!today) throw new Error("Falta la fecha de negocio");
  for (const [name, when] of [
    ["Arriendo vencido", "2020-01-01"],
    ["Factura de hoy", today],
    ["Cuota de hoy", today],
  ] as const) {
    await page.goto("/accounts/new");
    await page.getByLabel("Nombre", { exact: true }).fill(name);
    await page.getByLabel("Monto total", { exact: true }).fill("125000,49");
    await page.locator("input[type=date]").first().fill(when);
    await page.getByRole("button", { name: "Crear cuenta" }).click();
    await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]+$/);
  }
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "2 movimientos" })).toBeVisible();
  const overdue = page.getByRole("region", { name: /Vencidos/ });
  await expect(overdue.getByText("Arriendo vencido")).toBeVisible();
  await page.getByRole("link", { name: "Semana siguiente" }).click();
  await expect(page.getByRole("heading", { name: "Día sin movimientos" })).toBeVisible();
  await expect(overdue).toBeVisible();
  await page.getByRole("link", { name: "Hoy", exact: true }).click();
  await expect(page.getByRole("heading", { name: "2 movimientos" })).toBeVisible();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await expect(
      page.getByRole("navigation", { name: "Elegir fecha" }).getByRole("link"),
    ).toHaveCount(7);
  }
  await page.getByRole("link", { name: /Factura de hoy/ }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Registrar pago" })).toBeVisible();
});
