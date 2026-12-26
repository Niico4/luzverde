import { expect, type Page, test } from '@playwright/test';

import { addDays, todayInBogota } from '../src/lib/dates';
import { chooseOption, fillDate, registerUser } from './helpers';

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

test('an editable calculated credit keeps its hidden category on the edit form', async ({
  page,
}) => {
  await registerUser(page, 'credit-edit-category');
  await page.goto('/credits/new');

  await fillCalculatedCredit(page, 'Crédito con categoría', '100000', '2');
  await chooseOption(page, /Categoría/, 'Educación');

  await page
    .getByRole('button', { name: 'Crear crédito', exact: true })
    .click();

  await expect(page).toHaveURL(/\/credits\/[0-9a-f-]+$/);
  const creditUrl = page.url();

  await page.goto('/settings/categories');
  await page.getByRole('tab', { name: 'Créditos', exact: true }).click();
  await page.getByRole('button', { name: 'Ocultar Educación' }).click();

  await page.goto(`${creditUrl}/edit`);

  await expect(
    page.getByRole('heading', { name: 'Editar crédito' }),
  ).toBeVisible();
  await expect(
    page.getByRole('textbox', { name: /Nombre del crédito/ }),
  ).toHaveValue('Crédito con categoría');
  await expect(
    page.getByRole('button', {
      name: /Categoría.*Educación|Educación.*Categoría/,
    }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page).toHaveURL(creditUrl);
});

test('editing stays blocked after an installment payment or settlement', async ({
  page,
}) => {
  test.setTimeout(90_000);

  await registerUser(page, 'credit-edit-locked');

  await page.goto('/credits/new');
  await fillCalculatedCredit(page, 'Crédito con pago', '100000', '2');
  await page
    .getByRole('button', { name: 'Crear crédito', exact: true })
    .click();
  await expect(page).toHaveURL(/\/credits\/[0-9a-f-]+$/);
  const paidCreditUrl = page.url();

  await page.getByRole('button', { name: 'Registrar pago' }).click();
  await page
    .getByRole('dialog', { name: 'Registrar pago' })
    .getByRole('button', { name: 'Confirmar', exact: true })
    .click();
  await expect(
    page
      .getByRole('region', { name: 'Historial de pagos' })
      .getByText('Pago de cuota', { exact: true }),
  ).toBeVisible();

  await page.goto(`${paidCreditUrl}/edit`);
  await expect(
    page.getByText('Este crédito no se puede editar', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/Ya tienes pagos registrados/)).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Guardar cambios' }),
  ).toHaveCount(0);

  await page.goto('/credits/new');
  await fillCalculatedCredit(page, 'Crédito liquidado', '100000', '2');
  await page
    .getByRole('button', { name: 'Crear crédito', exact: true })
    .click();
  await expect(page).toHaveURL(/\/credits\/[0-9a-f-]+$/);
  const settledCreditUrl = page.url();

  await page
    .getByRole('button', { name: 'Liquidar anticipadamente', exact: true })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Liquidar crédito' });
  await dialog.getByRole('textbox', { name: /Importe pagado/ }).fill('90000');
  await dialog.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(page.getByText(/Liquidado por \$90\.000/)).toBeVisible();

  await page.goto(`${settledCreditUrl}/edit`);
  await expect(
    page.getByText('Este crédito no se puede editar', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/El crédito ya no está activo/)).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Guardar cambios' }),
  ).toHaveCount(0);
});
