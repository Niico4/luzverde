import { expect, test } from '@playwright/test';

import { addDays, addMonthsCalendar, todayInBogota } from '../src/lib/dates';
import { chooseOption, fillDate, registerUser } from './helpers';

test('detail keeps titles and category names for calculated and known credits', async ({
  page,
}) => {
  await registerUser(page, 'credit-detail');
  const today = todayInBogota();

  await page.goto('/credits/new');
  await page
    .getByRole('textbox', { name: /Nombre del crédito/ })
    .fill('Detalle calculado');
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
  await fillDate(page, 'Fecha de inicio', addDays(today, -1));
  await fillDate(page, 'Primer vencimiento', today);
  await chooseOption(page, /Categoría/, 'Educación');
  await page
    .getByRole('button', { name: 'Crear crédito', exact: true })
    .click();

  await expect(page).toHaveURL(/\/credits\/[0-9a-f-]+$/);
  await expect(page).toHaveTitle(/Detalle calculado/);
  await expect(page.getByText(/Sin entidad · Educación/)).toBeVisible();
  const calculatedUrl = page.url();

  await page.goto('/settings/categories');
  await page.getByRole('tab', { name: 'Créditos', exact: true }).click();
  await page.getByRole('button', { name: 'Ocultar Educación' }).click();

  await page.goto(calculatedUrl);
  await expect(page).toHaveTitle(/Detalle calculado/);
  await expect(
    page.getByRole('heading', { name: 'Detalle calculado' }),
  ).toBeVisible();
  await expect(page.getByText(/Sin entidad · Educación/)).toBeVisible();

  await page.goto('/credits/new');
  await page
    .getByRole('textbox', { name: /Nombre del crédito/ })
    .fill('Detalle conocido');
  await page
    .getByRole('textbox', { name: /Valor de cada cuota/ })
    .fill('50000');
  await chooseOption(page, /Número de cuotas\*$/, 'Otro plazo');
  await page.getByRole('textbox', { name: /^Cuotas personalizadas/ }).fill('2');
  await fillDate(page, 'Fecha de inicio', addMonthsCalendar(today, -1));
  await fillDate(page, 'Primer vencimiento', today);
  await chooseOption(page, /Categoría/, 'Vehículo');
  await page
    .getByRole('button', { name: 'Crear crédito', exact: true })
    .click();

  await expect(page).toHaveURL(/\/credits\/[0-9a-f-]+$/);
  await expect(page).toHaveTitle(/Detalle conocido/);
  await expect(
    page.getByRole('heading', { name: 'Detalle conocido' }),
  ).toBeVisible();
  await expect(page.getByText(/Sin entidad · Vehículo/)).toBeVisible();
});
