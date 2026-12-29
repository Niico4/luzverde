import { expect, test } from '@playwright/test';

import { todayInBogota } from '../src/lib/dates';
import { fillDate, registerUser } from './helpers';

test('keeps dependent balances fresh after paying an account', async ({
  page,
}) => {
  await registerUser(page, 'refresh-account');
  await page.goto('/accounts/new');
  await page
    .getByRole('textbox', { name: /Nombre de la cuenta/ })
    .fill('Cuenta fresca');
  await page.getByRole('textbox', { name: /Importe total/ }).fill('100');
  await fillDate(page, 'Fecha límite de pago', todayInBogota());
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]+$/);

  await page.getByRole('button', { name: 'Registrar pago' }).click();
  const dialog = page.getByRole('dialog', { name: 'Registrar pago' });
  await dialog.getByRole('textbox', { name: /Importe del pago/ }).fill('10');
  await dialog.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(page.getByText('Pago registrado correctamente.')).toBeVisible();
  await expect(
    page.getByRole('main').getByText('$90,00', { exact: true }),
  ).toBeVisible();
  await page
    .getByRole('alertdialog')
    .filter({ hasText: 'Pago registrado correctamente.' })
    .getByRole('button', { name: 'Close' })
    .click();

  await page.getByRole('link', { name: 'Inicio', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(
    page.locator('section[aria-labelledby="obligations-summary"]'),
  ).toContainText('$90');

  await page.getByRole('link', { name: 'Obligaciones', exact: true }).click();
  await expect(page).toHaveURL(/\/obligations$/);
  await expect(page.getByRole('main')).toContainText('$90');
});

test('keeps income views fresh after confirming a received income', async ({
  page,
}) => {
  await registerUser(page, 'refresh-income');
  await page.goto('/incomes/new');
  await page
    .getByRole('textbox', { name: /Nombre del ingreso/ })
    .fill('Ingreso fresco');
  await fillDate(page, 'Fecha prevista', todayInBogota());
  await page.getByRole('radio', { name: /^Una sola vez/ }).press('Space');
  await page.getByRole('textbox', { name: /^Importe/ }).fill('100');
  await page.getByRole('button', { name: 'Crear ingreso' }).click();
  await expect(page).toHaveURL(/\/incomes$/);
  await page
    .getByRole('link', { name: 'Ver detalle: Ingreso fresco', exact: true })
    .click();

  await page
    .getByRole('button', { name: 'Registrar ingreso recibido' })
    .click();
  const dialog = page.getByRole('dialog', {
    name: 'Registrar ingreso recibido',
  });
  await dialog.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(
    page.getByText('Ingreso registrado como recibido.', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Fecha de recepción', { exact: true }),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Mis ingresos', exact: true }).click();
  await expect(page).toHaveURL(/\/incomes$/);
  const income = page.getByRole('link', {
    name: 'Ver detalle: Ingreso fresco',
    exact: true,
  });
  await expect(income).toContainText('Recibido');
  await expect(income).toContainText('$100,00');
  await expect(
    page.getByRole('region', { name: 'Resumen de ingresos' }),
  ).toContainText('Recibido este mes');

  await page.getByRole('link', { name: 'Inicio', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.getByRole('link', { name: 'Ver panorama financiero' }).click();
  await expect(page).toHaveURL(/\/dashboard\/metrics$/);
  await expect(
    page.locator('section[aria-labelledby="registered-movements"]'),
  ).toContainText('$100');
});

test('keeps a prefetched route fresh after a mutation and across back/forward', async ({
  page,
}) => {
  await registerUser(page, 'refresh-prefetch');
  // In production, visible navigation links are prefetched from the dashboard.
  await page.waitForTimeout(500);

  await page.getByRole('button', { name: 'Anotar' }).click();
  await page.getByRole('link', { name: /Nueva cuenta simple/ }).click();
  await expect(page).toHaveURL(/\/accounts\/new$/);
  await page
    .getByRole('textbox', { name: /Nombre de la cuenta/ })
    .fill('Cuenta precargada');
  await page.getByRole('textbox', { name: /Importe total/ }).fill('100');
  await fillDate(page, 'Fecha límite de pago', todayInBogota());
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]+$/);

  await page.getByRole('link', { name: 'Obligaciones', exact: true }).click();
  await expect(page).toHaveURL(/\/obligations$/);
  await expect(page.getByRole('main')).toContainText('Cuenta precargada');
  await expect(page.getByRole('main')).toContainText('$100');

  await page.goBack();
  await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]+$/);
  await expect(
    page.getByRole('heading', { name: 'Cuenta precargada' }),
  ).toBeVisible();
  await page.goForward();
  await expect(page).toHaveURL(/\/obligations$/);
  await expect(page.getByRole('main')).toContainText('Cuenta precargada');
  await expect(page.getByRole('main')).toContainText('$100');

  await page.getByRole('link', { name: 'Inicio', exact: true }).press('Enter');
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(
    page.locator('section[aria-labelledby="obligations-summary"]'),
  ).toContainText('$100');

  await page.goBack();
  await expect(page).toHaveURL(/\/obligations$/);
  await expect(page.getByRole('main')).toContainText('$100');
  await page.goForward();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(
    page.locator('section[aria-labelledby="obligations-summary"]'),
  ).toContainText('$100');
});

test('keeps the header unread counter fresh after marking notifications read', async ({
  page,
}) => {
  await registerUser(page, 'refresh-notifications');
  await page.goto('/accounts/new');
  await page
    .getByRole('textbox', { name: /Nombre de la cuenta/ })
    .fill('Cuenta con aviso');
  await page.getByRole('textbox', { name: /Importe total/ }).fill('25');
  await fillDate(page, 'Fecha límite de pago', todayInBogota());
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]+$/);

  await page.getByRole('link', { name: 'Inicio', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  const notifications = page.locator('header a[href="/notifications"]');
  await expect(notifications).toHaveAttribute(
    'aria-label',
    /[1-9]\d* sin leer/,
  );

  await notifications.click();
  await expect(page).toHaveURL(/\/notifications$/);
  await page.getByRole('button', { name: 'Marcar todas' }).click();
  await expect(
    page.getByText('Estás al día con tus notificaciones.', { exact: true }),
  ).toBeVisible();
  await expect(notifications).toHaveAttribute('aria-label', /0 sin leer/);

  await page.getByRole('link', { name: 'Inicio', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.locator('header a[href="/notifications"]')).toHaveAttribute(
    'aria-label',
    /0 sin leer/,
  );
});
