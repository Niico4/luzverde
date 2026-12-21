import { expect, type Page, test } from '@playwright/test';

import { addDays, formatDateLong, todayInBogota } from '../src/lib/dates';
import { chooseOption, fillDate, registerUser } from './helpers';

async function expectSummary(page: Page, amounts: string[]) {
  await expect(
    page
      .locator('main dl')
      .filter({ hasText: /Pagos vencidos|Cobros vencidos/ })
      .locator('dd'),
  ).toHaveText(amounts);
}

test('keeps global balances across panels, filters and normalized search', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await registerUser(page, 'obligations');
  await page.goto('/obligations?view=invalid');
  await expect(page.getByRole('tab', { name: 'Todo' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.getByText('Nada pendiente por ahora')).toBeVisible();
  await expectSummary(page, ['$0', '$0', '$0', '$0']);
  for (const [tab, empty] of [
    ['Créditos', 'Aún no tienes créditos'],
    ['Cuentas', 'Aún no tienes cuentas'],
  ] as const) {
    await page.getByRole('tab', { name: tab }).click();
    await expect(page.getByText(empty)).toBeVisible();
  }
  let receivableUrl = '';
  for (const [name, amount, days, receivable] of [
    ['Matrícula', '120', -3, true],
    ['Alquiler', '75', -1, false],
  ] as const) {
    await page.goto('/accounts/new');
    if (receivable)
      await page
        .getByRole('radio', { name: /^Cuenta por cobrar/ })
        .press('Space');
    await page.getByRole('textbox', { name: /Nombre de la cuenta/ }).fill(name);
    await page.getByRole('textbox', { name: /Importe total/ }).fill(amount);
    await fillDate(
      page,
      receivable ? 'Fecha límite de cobro' : 'Fecha límite de pago',
      addDays(todayInBogota(), days),
    );
    await page.getByRole('button', { name: 'Crear cuenta' }).click();
    await expect(page).toHaveURL(/\/accounts\/[\da-f-]+$/);
    if (receivable) receivableUrl = page.url();
  }
  await page.goto('/obligations?view=all');
  const totals = ['$75', '$75', '$120', '$120'];
  await expectSummary(page, totals);
  const items = page.locator('main li a');
  await expect(items).toHaveCount(2);
  await expect(items.first()).toContainText('Matrícula');
  await chooseOption(page, /Orden/, 'Más reciente');
  await expect(items.first()).toContainText('Alquiler');
  await chooseOption(page, /Movimiento/, 'Por cobrar');
  await expect(items).toHaveCount(1);
  await expectSummary(page, totals);
  await page.getByRole('button', { name: 'Limpiar', exact: true }).click();
  await expect(items).toHaveCount(2);
  await page.getByRole('tab', { name: 'Créditos' }).click();
  await expectSummary(page, totals);
  await expect(page.getByText('Aún no tienes créditos')).toBeVisible();
  await page.getByRole('tab', { name: 'Cuentas' }).click();
  await expect(page).toHaveURL(/view=accounts$/);
  const search = page.getByLabel('Buscar cuentas');
  await search.fill('  MATRICULA ');
  await expect(items).toHaveCount(1);
  await expect(page.getByRole('link', { name: /Matrícula/ })).toBeVisible();
  await expectSummary(page, totals);
  await search.fill('ninguna');
  await expect(page.getByText('No encontramos cuentas')).toBeVisible();
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(items).toHaveCount(2);
  await page.getByRole('link', { name: /Matrícula/ }).click();
  await expect(page).toHaveURL(receivableUrl);
  await page.getByRole('button', { name: 'Reprogramar', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Reprogramar cuenta' });
  await expect(dialog).toBeVisible();
  const effective = addDays(todayInBogota(), 8);
  await fillDate(page, 'Nueva fecha de vencimiento', effective);
  await dialog.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  const reschedule = page
    .getByRole('region', { name: 'Historial de reprogramaciones' })
    .getByRole('listitem');
  await expect(reschedule).toHaveCount(1);
  await expect(
    reschedule.getByText(formatDateLong(effective), { exact: true }),
  ).toHaveAttribute('datetime', effective);
  await page.goto('/obligations');
  await expectSummary(page, ['$75', '$75', '$120', '$0']);
  await expect(items.last()).toContainText('Matrícula');
});
