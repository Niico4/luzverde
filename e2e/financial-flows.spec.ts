import { expect, type Page, test } from '@playwright/test';

import { addDays, todayInBogota } from '../src/lib/dates';
import { chooseOption, fillDate, registerUser, signOut } from './helpers';

async function fillCalculatedCredit(
  page: Page,
  title: string,
  capital: string,
  count: string,
) {
  await page.getByRole('textbox', { name: /Nombre del crédito/ }).fill(title);
  await page.getByRole('radio', { name: /Cuotas calculadas/ }).press('Space');
  await page.getByRole('textbox', { name: /Capital inicial/ }).fill(capital);
  await page.getByRole('textbox', { name: /Tasa de interés/ }).fill('0');
  await chooseOption(page, /Tipo de tasa/, 'Efectiva anual (EA)');
  await chooseOption(page, /Número de cuotas/, 'Otro plazo');
  await page
    .getByRole('textbox', { name: /Cuotas personalizadas/ })
    .fill(count);
  const today = todayInBogota();
  await fillDate(page, 'Fecha de inicio', addDays(today, -1));
  await fillDate(page, 'Primer vencimiento', today);
}

test('rejects a credit plan that would extend beyond year 9999', async ({
  page,
}) => {
  await registerUser(page, 'credit-9999');
  await page.goto('/credits/new');
  await page
    .getByRole('textbox', { name: /Nombre del crédito/ })
    .fill('Plan extremo');
  await page.getByRole('radio', { name: /Cuotas calculadas/ }).press('Space');
  await page.getByRole('textbox', { name: /Capital inicial/ }).fill('100000');
  await page.getByRole('textbox', { name: /Tasa de interés/ }).fill('0');
  await chooseOption(page, /Tipo de tasa/, 'Efectiva anual (EA)');
  await chooseOption(page, /Número de cuotas/, 'Otro plazo');
  await page.getByRole('textbox', { name: /Cuotas personalizadas/ }).fill('2');
  await fillDate(page, 'Fecha de inicio', '9999-11-01');
  await fillDate(page, 'Primer vencimiento', '9999-12-31');
  await page.getByRole('button', { name: 'Crear crédito' }).click();
  await expect(
    page.getByText('El plan de cuotas no puede superar el año 9999.'),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/credits\/new$/);
});

test('reads a 360-installment credit before and after its first payment', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await registerUser(page, 'credit-360');
  await page.goto('/credits/new');
  await fillCalculatedCredit(page, 'Plan de 360 cuotas', '36000', '360');
  await page.getByRole('button', { name: 'Crear crédito' }).click();
  await expect(
    page.getByRole('heading', { name: 'Plan de 360 cuotas' }),
  ).toBeVisible();
  const history = page.getByRole('region', { name: 'Historial de pagos' });
  await expect(history.getByText('Aún no hay pagos registrados')).toBeVisible();
  await page.getByRole('button', { name: 'Registrar pago' }).click();
  await page.getByRole('button', { name: 'Confirmar pago' }).click();
  await expect(
    history.getByText('Pago de cuota', { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(history.getByRole('listitem')).toHaveCount(1);
  await expect(history.getByText('$100,00', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: '$35.900', exact: true }),
  ).toBeVisible();
  await page.goto('/credits/new');
  await fillCalculatedCredit(page, 'Segundo plan', '2000', '2');
  await page.getByRole('button', { name: 'Crear crédito' }).click();
  await expect(
    page.getByRole('heading', { name: 'Segundo plan' }),
  ).toBeVisible();
  await expect(history.getByText('Aún no hay pagos registrados')).toBeVisible();
});

test('reuses the original credit request after an unconfirmed creation', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await registerUser(page, 'credit-uncertain');
  await page.goto('/credits/new');
  await fillCalculatedCredit(page, 'Crédito incierto', '100000', '2');

  let intercepted = false;
  await page.route('**/credits/new', async (route) => {
    if (route.request().method() !== 'POST' || intercepted) {
      await route.continue();
      return;
    }

    intercepted = true;
    const response = await route.fetch();
    await response.body();
    await route.abort('failed');
  });

  await page.getByRole('button', { name: 'Crear crédito' }).click();
  const form = page.getByRole('form', { name: 'Datos del crédito' });
  await expect(
    form.getByText(
      'No pudimos confirmar la creación. Puedes reintentar la misma solicitud sin cambiar sus datos.',
    ),
  ).toBeVisible();
  await expect(
    page.getByRole('textbox', { name: /Nombre del crédito/ }),
  ).toBeDisabled();
  await page.getByRole('button', { name: 'Reintentar creación' }).click();
  await expect(page).toHaveURL(/\/credits\/[0-9a-f-]+/, { timeout: 20_000 });
  await expect(
    page.getByRole('heading', { name: 'Crédito incierto' }),
  ).toBeVisible();
  await page.goto('/obligations?view=credits');
  await expect(
    page.getByRole('link', { name: /Crédito incierto/ }),
  ).toHaveCount(1);
});

test('creates a credit, pays its installments and closes it', async ({
  page,
}) => {
  await registerUser(page, 'credit');

  await page.goto('/credits/new');
  await fillCalculatedCredit(page, 'Crédito E2E', '1200000', '2');
  await page
    .getByRole('textbox', { name: /Entidad o acreedor/ })
    .fill('Banco E2E');
  let releaseSubmission = () => {};
  const holdSubmission = new Promise<void>((resolve) => {
    releaseSubmission = resolve;
  });
  const submissions: string[] = [];
  await page.route('**/credits/new', async (route) => {
    if (route.request().method() === 'POST') {
      submissions.push(route.request().url());
      await holdSubmission;
    }
    await route.continue();
  });
  await page.getByRole('button', { name: 'Crear crédito' }).click();
  try {
    const submit = page.getByRole('button', { name: 'Guardando crédito…' });
    await expect(submit).toBeDisabled();
    const form = page.getByRole('form', { name: 'Datos del crédito' });
    await expect(form).toHaveAttribute('aria-busy', 'true');
    await form.evaluate((element: HTMLFormElement) => element.requestSubmit());
  } finally {
    releaseSubmission();
  }

  await expect(page).toHaveURL(/\/credits\/[0-9a-f-]+/, { timeout: 20_000 });
  expect(submissions).toHaveLength(1);
  await expect(
    page.getByRole('heading', { name: 'Crédito E2E' }),
  ).toBeVisible();
  await expect(page.getByText('Saldo pendiente según el plan')).toBeVisible();

  for (let installment = 0; installment < 2; installment += 1) {
    await page.reload();
    await page.getByRole('button', { name: 'Registrar pago' }).click();
    await expect(
      page.getByRole('alertdialog', { name: 'Registrar pago' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Confirmar pago' }).click();
    // Refresh replaces the payment sheet when the confirmed installment is no longer next.
    await expect(page.getByText('Pago de cuota', { exact: true })).toHaveCount(
      installment + 1,
      {
        timeout: 20_000,
      },
    );
    if (installment === 0) {
      const detail = page.url();
      await page.goto('/obligations?view=credits');
      const card = page.getByRole('link', { name: /Crédito E2E/ });
      await expect(card).toContainText('Cuota 2 de 2');
      await expect(card).toContainText('50%');
      await expect(card).toContainText('$600.000');
      await card.click();
      await expect(page).toHaveURL(detail);
    }
  }

  await page.reload();
  await expect(page.getByText('No quedan cuotas pendientes.')).toBeVisible();
  await expect(page.getByText('Completado').first()).toBeVisible();
  await expect(page.getByText('Pagada').first()).toBeVisible();
  await expect(page.getByText('Pago de cuota')).toHaveCount(2);
});

test('registers consecutive payments with fresh balances without reloading', async ({
  page,
}) => {
  await registerUser(page, 'account');

  await page.goto('/accounts/new');
  await page
    .getByRole('textbox', { name: /Nombre de la cuenta/ })
    .fill('Cuenta E2E');
  await page.getByLabel('Persona o entidad').fill('Persona E2E');
  await page.getByRole('textbox', { name: /Importe total/ }).fill('200,99');
  await page.getByRole('button', { name: 'Crear cuenta' }).click();

  await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]+/, { timeout: 20_000 });
  await expect(page.getByRole('heading', { name: 'Cuenta E2E' })).toBeVisible();

  await page.getByRole('button', { name: 'Registrar pago' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  const paymentAmount = page.getByRole('textbox', { name: /Importe del pago/ });
  await expect(paymentAmount).toHaveValue('200,99');
  await paymentAmount.fill('0.005');
  await page.getByRole('button', { name: 'Confirmar pago' }).click();
  await expect(page.getByText(/sin separadores de miles/)).toBeVisible();
  await paymentAmount.fill('100,49');
  await page.getByRole('button', { name: 'Confirmar pago' }).click();

  await expect(page.getByText('Pago registrado correctamente.')).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(
    page.getByRole('main').getByText('$100,50', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Registrar pago' }).click();
  await expect(paymentAmount).toHaveValue('100,50');
  await page.getByRole('button', { name: 'Confirmar pago' }).click();
  await expect(page.getByText('Cuenta pagada')).toBeVisible();
  const history = page.getByRole('region', { name: 'Historial de pagos' });
  await expect(history.getByText('$100,49', { exact: true })).toBeVisible();
  await expect(history.getByText('$100,50', { exact: true })).toBeVisible();
  await page.goto('/obligations');
  await expect(page.getByText('Nada pendiente por ahora')).toBeVisible();
  await page.getByRole('tab', { name: 'Cuentas' }).click();
  await expect(page.getByRole('link', { name: /Cuenta E2E/ })).toContainText(
    'Pagada',
  );
});

for (const { amount, receivable } of [
  { amount: '100,49', receivable: false },
  { amount: '100,50', receivable: true },
]) {
  test(`confirms ${amount} with exact cents for ${receivable ? 'a collection' : 'a payment'}`, async ({
    page,
  }) => {
    await registerUser(page, 'cents');
    await page.goto('/accounts/new');
    if (receivable)
      await page.getByRole('radio', { name: /Por cobrar/ }).press('Space');
    await page
      .getByRole('textbox', { name: /Nombre de la cuenta/ })
      .fill('Cuenta con centavos');
    await page.getByRole('textbox', { name: /Importe total/ }).fill(amount);
    await page.getByRole('button', { name: 'Crear cuenta' }).click();
    await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]+$/);
    await page
      .getByRole('button', {
        name: receivable ? 'Registrar cobro' : 'Registrar pago',
      })
      .click();
    const dialog = page.getByRole('dialog');
    await expect(
      dialog.getByRole('textbox', {
        name: receivable ? /Importe del cobro/ : /Importe del pago/,
      }),
    ).toHaveValue(amount);
    await dialog
      .getByRole('button', {
        name: receivable ? 'Confirmar cobro' : 'Confirmar pago',
      })
      .click();
    await expect(
      page.getByText(receivable ? 'Cobro completado' : 'Cuenta pagada'),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole('region', {
        name: receivable ? 'Historial de cobros' : 'Historial de pagos',
      }),
    ).toBeVisible();
    const history = page.getByRole('region', {
      name: receivable ? 'Historial de cobros' : 'Historial de pagos',
    });
    await expect(
      history.getByText(`$${amount}`, { exact: true }),
    ).toBeVisible();
  });
}

test('settles a credit for the actual confirmed amount without paying each installment', async ({
  page,
}) => {
  await registerUser(page, 'settlement');
  await page.goto('/credits/new');
  await fillCalculatedCredit(page, 'Liquidación E2E', '100000', '2');
  await page.getByRole('button', { name: 'Crear crédito' }).click();
  await expect(page).toHaveURL(/\/credits\/[0-9a-f-]+$/);

  await page
    .getByRole('button', { name: 'Liquidar anticipadamente', exact: true })
    .click();
  const dialog = page.getByRole('dialog');
  await expect(
    dialog.getByText('Capital pendiente', { exact: true }),
  ).toBeVisible();
  await expect(
    dialog.getByText('Saldo contractual pendiente', { exact: true }),
  ).toBeVisible();
  await expect(
    dialog.getByRole('heading', { name: '$100.000,00', exact: true }),
  ).toBeVisible();
  await expect(dialog.getByText('$100.000,00', { exact: true })).toHaveCount(2);
  await dialog.getByRole('textbox', { name: /Importe pagado/ }).fill('90000');
  await dialog.getByRole('button', { name: 'Confirmar liquidación' }).click();
  await expect(
    page.getByText('Liquidada', { exact: true }).filter({ visible: true }),
  ).toHaveCount(2);
  await page.reload();
  await expect(page.getByText(/Liquidado por \$90\.000/)).toBeVisible();
  await expect(page.getByText('Pago de cuota', { exact: true })).toHaveCount(0);
});

test("a second user cannot see the first user's data", async ({ page }) => {
  await registerUser(page, 'owner');

  await page.goto('/credits/new');
  await fillCalculatedCredit(page, 'Crédito privado E2E', '100000', '1');
  await page.getByRole('button', { name: 'Crear crédito' }).click();
  await expect(page).toHaveURL(/\/credits\/[0-9a-f-]+/, { timeout: 20_000 });
  const privateDetail = page.url();

  await signOut(page);
  await registerUser(page, 'intruder');

  await page.goto('/obligations');
  await expect(page.getByText('Crédito privado E2E')).toHaveCount(0);
  await expect(page.getByText('Nada pendiente por ahora')).toBeVisible();
  await page.goto(privateDetail);
  await expect(
    page.getByRole('heading', { name: 'No encontramos esta página' }),
  ).toBeVisible();
});

test('payment sheet respects touch targets and safe areas at supported widths', async ({
  page,
}) => {
  await registerUser(page, 'sheet');
  await page.goto('/accounts/new');
  await page
    .getByRole('textbox', { name: /Nombre de la cuenta/ })
    .fill('Arriendo de prueba');
  await page.getByRole('textbox', { name: /Importe total/ }).fill('1250000,49');
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]+$/);
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--safe-top', '24px');
    document.documentElement.style.setProperty('--safe-bottom', '34px');
  });
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    const trigger = page.getByRole('button', { name: 'Registrar pago' });
    await trigger.click();
    const dialog = page.getByRole('dialog');
    const close = dialog.getByRole('button', { name: 'Cancelar', exact: true });
    await expect(close).toBeVisible();
    await expect
      .poll(async () => (await close.boundingBox())?.width ?? 0)
      .toBeGreaterThanOrEqual(44);
    await expect
      .poll(async () => (await close.boundingBox())?.height ?? 0)
      .toBeGreaterThanOrEqual(44);
    await expect(dialog).toHaveCSS('padding-bottom', '34px');
    await expect(
      dialog.getByRole('textbox', { name: /Importe del pago/ }),
    ).toHaveValue('1250000,49');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  }
});

test('weekly agenda shows actual commitments, keeps overdue items across weeks and links to details', async ({
  page,
}) => {
  await registerUser(page, 'agenda');
  await expect(
    page.getByText('Un día sin compromisos', { exact: true }),
  ).toBeVisible();
  const today = todayInBogota();
  for (const [name, when] of [
    ['Arriendo vencido', '2020-01-01'],
    ['Factura de hoy', today],
    ['Cuota de hoy', today],
  ] as const) {
    await page.goto('/accounts/new');
    await page.getByRole('textbox', { name: /Nombre de la cuenta/ }).fill(name);
    await page
      .getByRole('textbox', { name: /Importe total/ })
      .fill('125000,49');
    await fillDate(page, 'Fecha de vencimiento', when);
    await page.getByRole('button', { name: 'Crear cuenta' }).click();
    await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]+$/);
  }
  await page.goto('/dashboard');
  await expect(
    page
      .getByRole('region', { name: 'Agenda semanal' })
      .getByText('2 movimientos', { exact: true }),
  ).toBeVisible();
  const overdue = page.getByRole('region', { name: 'Requiere tu atención' });
  const reviewOverdue = overdue.getByRole('button', { name: /Revisar pagos/ });
  const overdueDialog = page.getByRole('dialog', { name: '1 pago vencido' });
  await reviewOverdue.click();
  await expect(
    overdueDialog.getByRole('link', { name: /Arriendo vencido/ }),
  ).toBeVisible();
  await overdueDialog.getByRole('button', { name: 'Cerrar' }).click();
  await page.getByRole('button', { name: 'Semana siguiente' }).click();
  await expect(
    page.getByText('Un día sin compromisos', { exact: true }),
  ).toBeVisible();
  await expect(overdue).toBeVisible();
  await reviewOverdue.click();
  await expect(
    overdueDialog.getByRole('link', { name: /Arriendo vencido/ }),
  ).toBeVisible();
  await overdueDialog.getByRole('button', { name: 'Cerrar' }).click();
  await page.getByRole('button', { name: 'Hoy', exact: true }).click();
  await expect(
    page
      .getByRole('region', { name: 'Agenda semanal' })
      .getByText('2 movimientos', { exact: true }),
  ).toBeVisible();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await expect(
      page
        .getByRole('grid', { name: /Agenda financiera semanal/ })
        .getByRole('gridcell'),
    ).toHaveCount(7);
  }
  await page.getByRole('link', { name: /Factura de hoy/ }).focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('button', { name: 'Registrar pago' }),
  ).toBeVisible();
});
