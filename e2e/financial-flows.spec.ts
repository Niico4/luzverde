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

  await page
    .getByRole('radio', { name: /^Quiero calcular mis cuotas/ })
    .press('Space');

  await page
    .getByRole('textbox', { name: /Importe del crédito/ })
    .fill(capital);

  await page.getByRole('textbox', { name: /Tasa de interés/ }).fill('0');

  await chooseOption(page, /Tipo de tasa\*$/, 'Efectiva anual (EA)');
  await chooseOption(page, /Número de cuotas\*$/, 'Otro plazo');

  await page
    .getByRole('textbox', { name: /^Cuotas personalizadas/ })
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

  await page
    .getByRole('radio', { name: /^Quiero calcular mis cuotas/ })
    .press('Space');

  await page
    .getByRole('textbox', { name: /Importe del crédito/ })
    .fill('100000');

  await page.getByRole('textbox', { name: /Tasa de interés/ }).fill('0');

  await chooseOption(page, /Tipo de tasa\*$/, 'Efectiva anual (EA)');
  await chooseOption(page, /Número de cuotas\*$/, 'Otro plazo');

  await page.getByRole('textbox', { name: /^Cuotas personalizadas/ }).fill('2');

  await fillDate(page, 'Fecha de inicio', '9999-11-01');
  await fillDate(page, 'Primer vencimiento', '9999-12-31');

  await page
    .getByRole('button', { name: 'Crear crédito', exact: true })
    .click();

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

  await page
    .getByRole('button', { name: 'Crear crédito', exact: true })
    .click();

  await expect(
    page.getByRole('heading', { name: 'Plan de 360 cuotas' }),
  ).toBeVisible();

  const history = page.getByRole('region', {
    name: 'Historial de pagos',
  });

  await expect(history.getByText('Aún no hay pagos registrados')).toBeVisible();

  await page.getByRole('button', { name: 'Registrar pago' }).click();

  const paymentDialog = page.getByRole('dialog', {
    name: 'Registrar pago',
  });

  await expect(paymentDialog).toBeVisible();

  await paymentDialog
    .getByRole('button', { name: 'Confirmar', exact: true })
    .click();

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

  await page
    .getByRole('button', { name: 'Crear crédito', exact: true })
    .click();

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

  await page
    .getByRole('button', { name: 'Crear crédito', exact: true })
    .click();

  const form = page.getByRole('form', {
    name: 'Datos del crédito',
  });

  await expect(
    form.getByText(
      'No pudimos confirmar la creación. Puedes reintentar la misma solicitud sin cambiar sus datos.',
    ),
  ).toBeVisible();

  await expect(
    page.getByRole('textbox', { name: /Nombre del crédito/ }),
  ).not.toBeEditable();
  await expect(
    page.getByRole('textbox', { name: /Nombre del crédito/ }),
  ).toHaveValue('Crédito incierto');

  // The server committed the first request even though the browser lost its response.
  const observer = await page.context().newPage();
  let originalDetail: string | null;
  try {
    await observer.goto('/obligations?view=credits');
    const original = observer.getByRole('link', { name: /Crédito incierto/ });
    await expect(original).toHaveCount(1);
    originalDetail = await original.getAttribute('href');
    expect(originalDetail).toMatch(/^\/credits\/[0-9a-f-]+\?view=credits$/);
  } finally {
    await observer.close();
  }

  await page.getByRole('button', { name: 'Reintentar creación' }).click();

  await expect(page).toHaveURL(
    (url) =>
      originalDetail !== null &&
      url.pathname === new URL(originalDetail, url.origin).pathname,
    { timeout: 20_000 },
  );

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
    .getByRole('textbox', { name: '¿A quién le debes?', exact: true })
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

  await page
    .getByRole('button', { name: 'Crear crédito', exact: true })
    .click();

  try {
    const submit = page.getByRole('button', {
      name: 'Creando crédito',
      exact: true,
    });

    await expect(submit).toBeDisabled();

    const form = page.getByRole('form', {
      name: 'Datos del crédito',
    });

    await expect(form).toHaveAttribute('aria-busy', 'true');

    await form.evaluate((element: HTMLFormElement) => element.requestSubmit());
  } finally {
    releaseSubmission();
  }

  await expect(page).toHaveURL(/\/credits\/[0-9a-f-]+/, {
    timeout: 20_000,
  });

  expect(submissions).toHaveLength(1);

  await expect(
    page.getByRole('heading', { name: 'Crédito E2E' }),
  ).toBeVisible();

  await expect(page.getByText('Saldo pendiente según el plan')).toBeVisible();

  for (let installment = 0; installment < 2; installment += 1) {
    await page.reload();

    await page.getByRole('button', { name: 'Registrar pago' }).click();

    const dialog = page.getByRole('dialog', {
      name: 'Registrar pago',
    });

    await expect(dialog).toBeVisible();

    await dialog
      .getByRole('button', { name: 'Confirmar', exact: true })
      .click();

    await expect(page.getByText('Pago de cuota', { exact: true })).toHaveCount(
      installment + 1,
      {
        timeout: 20_000,
      },
    );

    if (installment === 0) {
      const detail = page.url();

      await page.goto('/obligations?view=credits');

      const card = page.getByRole('link', {
        name: /Crédito E2E/,
      });

      await expect(card).toContainText('Cuota 2 de 2');
      await expect(card).toContainText('50%');
      await expect(card).toContainText('$600.000');

      await card.click();

      await expect(page).toHaveURL(`${detail}?view=credits`);
    }
  }

  await page.reload();

  await expect(page.getByText('No quedan cuotas pendientes.')).toBeVisible();

  await expect(page.getByText('Completado', { exact: true })).toBeVisible();

  await expect(
    page
      .getByRole('region', { name: 'Plan de cuotas' })
      .getByText('Pagada', { exact: true })
      .filter({ visible: true }),
  ).toHaveCount(2);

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

  await page
    .getByLabel('¿A quién debes pagar?', { exact: true })
    .fill('Persona E2E');

  await page.getByRole('textbox', { name: /Importe total/ }).fill('200,99');

  await fillDate(page, 'Fecha límite de pago', todayInBogota());
  await page.getByRole('button', { name: 'Crear cuenta' }).click();

  await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]+/, {
    timeout: 20_000,
  });

  await expect(page.getByRole('heading', { name: 'Cuenta E2E' })).toBeVisible();

  await page.getByRole('button', { name: 'Registrar pago' }).click();

  const dialog = page.getByRole('dialog', {
    name: 'Registrar pago',
  });

  await expect(dialog).toBeVisible();

  const paymentAmount = dialog.getByRole('textbox', {
    name: /Importe del pago/,
  });

  await expect(paymentAmount).toHaveValue('200,99');

  await paymentAmount.fill('0.005');

  await dialog.getByRole('button', { name: 'Confirmar', exact: true }).click();

  await expect(dialog.getByText(/sin separadores de miles/i)).toBeVisible();

  await paymentAmount.fill('100,49');

  await dialog.getByRole('button', { name: 'Confirmar', exact: true }).click();

  await expect(page.getByText('Pago registrado correctamente.')).toBeVisible({
    timeout: 20_000,
  });

  await expect(dialog).toBeHidden();

  await expect(
    page.getByRole('main').getByText('$100,50', { exact: true }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Registrar pago' }).click();

  await expect(dialog).toBeVisible();
  await expect(paymentAmount).toHaveValue('100,50');

  await dialog.getByRole('button', { name: 'Confirmar', exact: true }).click();

  await expect(page.getByText('Cuenta pagada')).toBeVisible();

  const history = page.getByRole('region', {
    name: 'Historial de pagos',
  });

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
  test(`confirms ${amount} with exact cents for ${
    receivable ? 'a collection' : 'a payment'
  }`, async ({ page }) => {
    await registerUser(page, 'cents');
    await page.goto('/accounts/new');

    if (receivable) {
      await page
        .getByRole('radio', { name: /^Cuenta por cobrar/ })
        .press('Space');
    }

    await page
      .getByRole('textbox', { name: /Nombre de la cuenta/ })
      .fill('Cuenta con centavos');

    await page.getByRole('textbox', { name: /Importe total/ }).fill(amount);

    await fillDate(
      page,
      receivable ? 'Fecha límite de cobro' : 'Fecha límite de pago',
      todayInBogota(),
    );
    await page.getByRole('button', { name: 'Crear cuenta' }).click();

    await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]+$/);

    await page
      .getByRole('button', {
        name: receivable ? 'Registrar cobro' : 'Registrar pago',
      })
      .click();

    const dialog = page.getByRole('dialog', {
      name: receivable ? 'Registrar cobro' : 'Registrar pago',
    });

    await expect(
      dialog.getByRole('textbox', {
        name: receivable ? /Importe del cobro/ : /Importe del pago/,
      }),
    ).toHaveValue(amount);

    await dialog
      .getByRole('button', {
        name: 'Confirmar',
        exact: true,
      })
      .click();

    await expect(
      page.getByText(receivable ? 'Cobro completado' : 'Cuenta pagada'),
    ).toBeVisible();

    await page.reload();

    const history = page.getByRole('region', {
      name: receivable ? 'Historial de cobros' : 'Historial de pagos',
    });

    await expect(history).toBeVisible();

    await expect(
      history.getByText(`$${amount}`, { exact: true }),
    ).toBeVisible();
  });
}

test('preserves a historical collection and deducts a new partial collection', async ({
  page,
}) => {
  await registerUser(page, 'historical-collection');
  await page.goto('/accounts/new');
  await page.getByRole('radio', { name: /^Cuenta por cobrar/ }).press('Space');
  await page
    .getByRole('textbox', { name: /Nombre de la cuenta/ })
    .fill('Cobro con historial');
  await page
    .getByRole('textbox', { name: /Importe total por cobrar/ })
    .fill('200,99');
  await page
    .getByRole('switch', { name: '¿Ya recibiste una parte?' })
    .press('Space');
  await page
    .getByRole('textbox', { name: 'Importe ya recibido*', exact: true })
    .fill('50,49');
  const historicalDate = addDays(todayInBogota(), -1);
  await fillDate(page, 'Fecha límite de cobro', todayInBogota());
  await fillDate(page, 'Fecha del cobro', historicalDate);
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]+$/);

  const history = page.getByRole('region', { name: 'Historial de cobros' });
  const historical = history
    .getByRole('listitem')
    .filter({ hasText: '$50,49' });
  const summary = page.getByRole('region', { name: 'Resumen de la cuenta' });
  await expect(historical.getByRole('time')).toHaveAttribute(
    'datetime',
    historicalDate,
  );
  await expect(
    summary.getByRole('heading', { name: '$150,50', exact: true }),
  ).toBeVisible();

  await page
    .getByRole('button', { name: 'Registrar cobro', exact: true })
    .click();
  const dialog = page.getByRole('dialog', {
    name: 'Registrar cobro',
    exact: true,
  });
  const amount = dialog.getByRole('textbox', { name: /Importe del cobro/ });
  await expect(amount).toHaveValue('150,50');
  await amount.fill('25,01');
  await dialog.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(
    summary.getByRole('heading', { name: '$125,49', exact: true }),
  ).toBeVisible();

  await page.reload();
  await expect(
    summary.getByRole('heading', { name: '$125,49', exact: true }),
  ).toBeVisible();
  await expect(history.getByRole('listitem')).toHaveCount(2);
  await expect(historical.getByRole('time')).toHaveAttribute(
    'datetime',
    historicalDate,
  );
  await expect(history.getByText('$25,01', { exact: true })).toBeVisible();
});

test('settles a credit for the actual confirmed amount without paying each installment', async ({
  page,
}) => {
  await registerUser(page, 'settlement');
  await page.goto('/credits/new');

  await fillCalculatedCredit(page, 'Liquidación E2E', '100000', '2');

  await page
    .getByRole('button', { name: 'Crear crédito', exact: true })
    .click();

  await expect(page).toHaveURL(/\/credits\/[0-9a-f-]+$/);

  await page
    .getByRole('button', {
      name: 'Liquidar anticipadamente',
      exact: true,
    })
    .click();

  const dialog = page.getByRole('dialog', {
    name: 'Liquidar crédito',
  });

  await expect(dialog).toBeVisible();

  await expect(
    dialog.getByText('Capital pendiente', { exact: true }),
  ).toBeVisible();

  await expect(
    dialog.getByText('Saldo contractual pendiente', { exact: true }),
  ).toBeVisible();

  await expect(dialog.getByText('$100.000,00', { exact: true })).toHaveCount(2);
  await expect(
    dialog.getByRole('heading', { name: '$100.000,00', exact: true }),
  ).toBeVisible();

  await dialog.getByRole('textbox', { name: /Importe pagado/ }).fill('90000');

  await dialog.getByRole('button', { name: 'Confirmar', exact: true }).click();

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

  await page
    .getByRole('button', { name: 'Crear crédito', exact: true })
    .click();

  await expect(page).toHaveURL(/\/credits\/[0-9a-f-]+/, {
    timeout: 20_000,
  });

  const privateDetail = page.url();

  await signOut(page);
  await registerUser(page, 'intruder');

  await page.goto('/obligations');

  await expect(page.getByText('Crédito privado E2E')).toHaveCount(0);

  await expect(page.getByText('Nada pendiente por ahora')).toBeVisible();

  await page.goto(privateDetail);

  await expect(
    page.getByRole('heading', {
      name: 'No encontramos esta página',
    }),
  ).toBeVisible();
});

test('payment modal respects touch targets and viewport at supported widths', async ({
  page,
}) => {
  await registerUser(page, 'sheet');
  await page.goto('/accounts/new');

  await page
    .getByRole('textbox', { name: /Nombre de la cuenta/ })
    .fill('Arriendo de prueba');

  await page.getByRole('textbox', { name: /Importe total/ }).fill('1250000,49');

  await fillDate(page, 'Fecha límite de pago', todayInBogota());
  await page.getByRole('button', { name: 'Crear cuenta' }).click();

  await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]+$/);

  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });

    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBe(width);

    const trigger = page.getByRole('button', {
      name: 'Registrar pago',
    });

    await trigger.tap();

    const dialog = page.getByRole('dialog', {
      name: 'Registrar pago',
    });

    await expect(dialog).toBeVisible();

    const cancel = dialog.getByRole('button', {
      name: 'Cancelar',
      exact: true,
    });

    const confirm = dialog.getByRole('button', {
      name: 'Confirmar',
      exact: true,
    });

    for (const button of [cancel, confirm]) {
      await expect(button).toBeVisible();

      await expect
        .poll(async () => (await button.boundingBox())?.width ?? 0)
        .toBeGreaterThanOrEqual(44);

      await expect
        .poll(async () => (await button.boundingBox())?.height ?? 0)
        .toBeGreaterThanOrEqual(44);

      await expect
        .poll(() =>
          button.evaluate((node) => {
            const rect = node.getBoundingClientRect();

            return (
              rect.left >= 0 &&
              rect.right <= window.innerWidth &&
              rect.top >= 0 &&
              rect.bottom <= window.innerHeight
            );
          }),
        )
        .toBe(true);
    }

    await expect
      .poll(() =>
        dialog.evaluate((node) => {
          const rect = node.getBoundingClientRect();

          return (
            rect.left >= 0 &&
            rect.right <= window.innerWidth &&
            rect.top >= 0 &&
            rect.bottom <= window.innerHeight
          );
        }),
      )
      .toBe(true);

    await expect(
      dialog.getByRole('textbox', { name: /Importe del pago/ }),
    ).toHaveValue('1250000,49');

    await page.keyboard.press('Escape');

    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();

    await trigger.tap();
    await expect(dialog).toBeVisible();
    await cancel.tap();
    await expect(dialog).toBeHidden();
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

    await fillDate(page, 'Fecha límite de pago', when);

    await page.getByRole('button', { name: 'Crear cuenta' }).click();

    await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]+$/);
  }

  await page.goto('/dashboard');

  await expect(
    page
      .getByRole('region', { name: 'Agenda semanal' })
      .getByText('2 movimientos', { exact: true }),
  ).toBeVisible();

  const overdue = page.getByRole('region', {
    name: 'Requiere tu atención',
  });

  const reviewOverdue = overdue.getByRole('button', {
    name: /Revisar pagos/,
  });

  const overdueDialog = page.getByRole('dialog', {
    name: '1 pago vencido',
  });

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
