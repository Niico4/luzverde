import { expect, test } from '@playwright/test';

import { addDays, addMonthsCalendar, todayInBogota } from '../src/lib/dates';
import { chooseOption, fillDate, registerUser } from './helpers';

test('known installments preserve contractual amounts through payment and settlement', async ({
  page,
}) => {
  await registerUser(page, 'known-credit');
  const today = todayInBogota();
  await page.goto('/credits/new');
  await page
    .getByRole('textbox', { name: /Nombre del crédito/ })
    .fill('Equipo a cuotas');
  await page.getByRole('radio', { name: /Cuotas conocidas/ }).press('Space');
  await page
    .getByRole('textbox', { name: /Valor de cada cuota/ })
    .fill('185000');
  await chooseOption(page, /Número de cuotas/, '24 cuotas');
  await fillDate(page, 'Fecha de inicio', addMonthsCalendar(today, -6));
  await fillDate(page, 'Primer vencimiento', addMonthsCalendar(today, -5));
  await page
    .getByRole('switch', { name: /Registrar pagos anteriores/ })
    .press('Space');
  const paidInstallments = page.getByRole('textbox', {
    name: 'Cuotas ya pagadas',
  });
  await paidInstallments.fill('4');
  await paidInstallments.press('Tab');
  await fillDate(page, 'Fecha del último pago', today);
  await expect(page.getByText('$4.440.000,00', { exact: true })).toBeVisible();
  await expect(page.getByText('Interés total', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Crear crédito' }).click();
  await expect(page).toHaveURL(/\/credits\/[0-9a-f-]+$/);
  await expect(page.getByText('$740.000', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: '$3.700.000', exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Capital inicial', { exact: true })).toHaveCount(
    0,
  );
  await expect(page.getByText('Tasa de interés', { exact: true })).toHaveCount(
    0,
  );

  const creditUrl = page.url();
  await page.goto('/obligations');
  await expect(
    page.getByRole('link', {
      name: /Equipo a cuotas.*Cuota 5 de 24.*\$185\.000/,
    }),
  ).toBeVisible();
  await page.goto(creditUrl);
  await page.getByRole('button', { name: 'Registrar pago' }).click();
  await expect(
    page
      .getByRole('alertdialog', { name: 'Registrar pago' })
      .getByText('$185.000,00', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Confirmar pago' }).click();
  await expect(page.getByText('$925.000', { exact: true })).toBeVisible();

  await page
    .getByRole('button', { name: 'Liquidar anticipadamente', exact: true })
    .click();
  const dialog = page.getByRole('dialog');
  await expect(
    dialog.getByText('Saldo contractual pendiente', { exact: true }),
  ).toBeVisible();
  await expect(
    dialog.getByRole('heading', { name: '$3.515.000,00', exact: true }),
  ).toBeVisible();
  await expect(
    dialog.getByText('Capital pendiente', { exact: true }),
  ).toHaveCount(0);
  await dialog
    .getByRole('textbox', { name: /Importe pagado/ })
    .fill('3300000,49');
  await dialog.getByRole('button', { name: 'Confirmar liquidación' }).click();
  await expect(page.getByText(/Liquidado por \$3\.300\.000,49/)).toBeVisible();
  await expect(page.getByText('Pago de cuota', { exact: true })).toHaveCount(5);
  const history = page.getByRole('region', { name: 'Historial de pagos' });
  await expect(history.getByRole('listitem')).toHaveCount(6);
  await expect(
    history.getByText('Liquidación del crédito', { exact: true }),
  ).toHaveCount(1);
  await expect(
    history.getByText('$3.300.000,49', { exact: true }),
  ).toBeVisible();
  await page.goto('/obligations?view=credits');
  const closed = page.getByRole('link', { name: /Equipo a cuotas/ });
  await expect(closed).toContainText('Sin cuotas pendientes');
  await expect(closed.getByRole('progressbar')).toHaveAttribute(
    'aria-valuenow',
    /20/,
  );
  await expect(closed).toContainText('Cuotas pagadas · 5 de 24');
  await closed.click();
  await expect(page).toHaveURL(creditUrl);
});

test('an unpaid known credit can change its amount but not its mode', async ({
  page,
}) => {
  await registerUser(page, 'known-edit');
  await page.goto('/credits/new');
  await page
    .getByRole('textbox', { name: /Nombre del crédito/ })
    .fill('Compra sin desglose');
  await page.getByRole('radio', { name: /Cuotas conocidas/ }).press('Space');
  await page
    .getByRole('textbox', { name: /Valor de cada cuota/ })
    .fill('10,49');
  await chooseOption(page, /Número de cuotas/, 'Otro plazo');
  await page.getByRole('textbox', { name: /Cuotas personalizadas/ }).fill('1');
  const today = todayInBogota();
  await fillDate(page, 'Fecha de inicio', addDays(today, -1));
  await fillDate(page, 'Primer vencimiento', today);
  await page.getByRole('button', { name: 'Crear crédito' }).click();
  await expect(page).toHaveURL(/\/credits\/[0-9a-f-]+$/);
  await page.getByRole('button', { name: 'Más acciones' }).click();
  await page.getByRole('menuitem', { name: 'Editar crédito' }).click();
  await expect(
    page.getByText('Cuotas conocidas', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('radiogroup', { name: 'Modalidad del crédito' }),
  ).toHaveCount(0);
  await page
    .getByRole('textbox', { name: /Valor de cada cuota/ })
    .fill('20,51');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page).toHaveURL(/\/credits\/[0-9a-f-]+$/);
  await page.getByRole('button', { name: 'Registrar pago' }).click();
  await expect(
    page
      .getByRole('alertdialog', { name: 'Registrar pago' })
      .getByText('$20,51', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Confirmar pago' }).click();
  await expect(page.getByText('Completado', { exact: true })).toBeVisible();
});
