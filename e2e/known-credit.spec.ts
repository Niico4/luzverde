import { expect, test } from '@playwright/test';

import { addMonthsCalendar, todayInBogota } from '../src/lib/dates';
import { registerUser } from './helpers';

test('known installments preserve contractual amounts through payment and settlement', async ({
  page,
}) => {
  await registerUser(page, 'known-credit');
  const today = todayInBogota();
  await page.goto('/credits/new');
  await page.getByLabel('Nombre', { exact: true }).fill('Equipo a cuotas');
  await page.getByLabel('Modalidad').selectOption('KNOWN');
  await page.getByLabel('Importe de cada cuota').fill('185000');
  await page.getByLabel('Número de cuotas').fill('24');
  await page.getByLabel('Fecha de inicio').fill(addMonthsCalendar(today, -6));
  await page
    .getByLabel('Primer vencimiento')
    .fill(addMonthsCalendar(today, -5));
  await page.getByLabel('Cuotas ya pagadas').fill('4');
  await page.getByLabel('Último pago').fill(today);
  await expect(page.getByText('$4.440.000', { exact: true })).toBeVisible();
  await expect(page.getByText('Interés total', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Crear crédito' }).click();
  await expect(page).toHaveURL(/\/credits\/[0-9a-f-]+$/);
  await expect(page.getByText('$740.000', { exact: true })).toBeVisible();
  await expect(page.getByText('$3.700.000', { exact: true })).toBeVisible();
  await expect(page.getByText('Capital inicial', { exact: true })).toHaveCount(
    0,
  );
  await expect(page.getByText('Tasa de interés', { exact: true })).toHaveCount(
    0,
  );

  const creditUrl = page.url();
  await page.goto('/obligations');
  await expect(
    page
      .getByRole('link')
      .filter({ hasText: /Equipo a cuotas/ })
      .filter({ hasText: '$185.000' })
      .first(),
  ).toBeVisible();
  await page.goto(creditUrl);
  await page.getByRole('button', { name: 'Registrar pago' }).click();
  await expect(
    page.getByRole('dialog').getByText('$185.000', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Confirmar pago' }).click();
  await expect(page.getByText('$925.000', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Liquidar', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/Total contractual:/)).toContainText(
    '$3.515.000,00',
  );
  await expect(dialog.getByText(/Capital pendiente:/)).toHaveCount(0);
  await dialog.getByLabel('Importe efectivamente pagado').fill('3300000,49');
  await dialog.getByRole('button', { name: 'Confirmar liquidación' }).click();
  await expect(page.getByText(/Liquidado por \$3\.300\.000,49/)).toBeVisible();
  await expect(page.getByText('Pago de cuota', { exact: true })).toHaveCount(5);
});

test('an unpaid known credit can change its amount but not its mode', async ({
  page,
}) => {
  await registerUser(page, 'known-edit');
  await page.goto('/credits/new');
  await page.getByLabel('Nombre', { exact: true }).fill('Compra sin desglose');
  await page.getByLabel('Modalidad').selectOption('KNOWN');
  await page.getByLabel('Importe de cada cuota').fill('10,49');
  await page.getByLabel('Número de cuotas').fill('1');
  await page.getByRole('button', { name: 'Crear crédito' }).click();
  await expect(page).toHaveURL(/\/credits\/[0-9a-f-]+$/);
  await page.getByRole('link', { name: 'Editar' }).click();
  await expect(
    page.getByText('Cuotas conocidas', { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel('Modalidad')).toHaveCount(0);
  await page.getByLabel('Importe de cada cuota').fill('20,51');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page).toHaveURL(/\/credits\/[0-9a-f-]+$/);
  await page.getByRole('button', { name: 'Registrar pago' }).click();
  await expect(
    page.getByRole('dialog').getByText('$20,51', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Confirmar pago' }).click();
  await expect(page.getByText('Completado', { exact: true })).toBeVisible();
});
