import { expect, test } from '@playwright/test';

import { addDays, todayInBogota } from '../src/lib/dates';
import { chooseOption, fillDate, registerUser } from './helpers';

test('creates received and future incomes', async ({ page }) => {
  await registerUser(page, 'income');

  await page.getByRole('button', { name: 'Anotar' }).click();
  await page.getByRole('link', { name: /Nuevo ingreso/ }).click();
  await expect(
    page.getByRole('button', { name: 'Crear ingreso', exact: true }),
  ).toHaveCount(1);
  await page
    .getByRole('textbox', { name: /Nombre del ingreso/ })
    .fill('Ingreso recibido E2E');
  await fillDate(page, 'Fecha prevista de recepción', todayInBogota());
  await page.getByRole('radio', { name: /^Único/ }).press('Space');
  await page.getByRole('textbox', { name: /^Importe/ }).fill('500000');
  await page
    .getByRole('checkbox', { name: /Ya recibí este dinero/ })
    .press('Space');
  await page.getByRole('button', { name: 'Crear ingreso' }).click();

  await expect(page).toHaveURL(/\/incomes$/, { timeout: 20_000 });
  await expect(page.getByText('Ingreso recibido E2E')).toBeVisible();
  await expect(page.getByText('Recibido').first()).toBeVisible();

  await page.goto('/incomes/new');
  await page
    .getByRole('textbox', { name: /Nombre del ingreso/ })
    .fill('Ingreso futuro E2E');
  await page.getByRole('radio', { name: /^Único/ }).press('Space');
  await page.getByRole('textbox', { name: /^Importe/ }).fill('250000');
  await fillDate(
    page,
    'Fecha prevista de recepción',
    addDays(todayInBogota(), 14),
  );
  await page.getByRole('button', { name: 'Crear ingreso' }).click();

  await expect(page).toHaveURL(/\/incomes$/, { timeout: 20_000 });
  await expect(page.getByText('Ingreso futuro E2E')).toBeVisible();
  await expect(page.getByText('Por recibir').first()).toBeVisible();

  const single = page.getByRole('tab', { name: 'Únicos' });
  await single.click();
  await expect(single).toHaveAttribute('aria-selected', 'true');
  await chooseOption(page, /Estado/, 'Por recibir');
  await expect(page).toHaveURL(/type=single&state=pending/);
  await page
    .getByRole('link', { name: 'Ver detalle: Ingreso futuro E2E' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Ingreso futuro E2E' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Mis ingresos' }).click();
  await expect(page).toHaveURL(/type=single&state=pending/);
  await page.goto('/incomes?type=recurring&state=pending');
  await expect(
    page.getByRole('link', { name: 'Limpiar filtros', exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Ingreso futuro E2E')).toHaveCount(0);
  await page.goto('/dashboard');
  await expect(
    page.getByRole('region', { name: 'Agenda semanal' }).getByRole('link', {
      name: /Ingreso recibido E2E.*Recibido.*\$500\.000/,
    }),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Ver panorama financiero' }).click();
  await expect(page).toHaveURL(/\/dashboard\/metrics$/);
  await expect(
    page.getByText('Saldo registrado', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Pagos registrados', { exact: true }),
  ).toBeVisible();
});

test('receives an income and refreshes detail, list and dashboard', async ({
  page,
}) => {
  await registerUser(page, 'receive');

  await page.goto('/incomes/new');
  await page
    .getByRole('textbox', { name: /Nombre del ingreso/ })
    .fill('Ingreso por recibir E2E');
  await page.getByRole('radio', { name: /^Único/ }).press('Space');
  await page.getByRole('textbox', { name: /^Importe/ }).fill('300000');
  await fillDate(page, 'Fecha prevista de recepción', todayInBogota());
  await page.getByRole('button', { name: 'Crear ingreso' }).click();

  await expect(page).toHaveURL(/\/incomes$/, { timeout: 20_000 });
  await page
    .getByRole('link', { name: 'Ver detalle: Ingreso por recibir E2E' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Ingreso por recibir E2E' }),
  ).toBeVisible();

  await page
    .getByRole('button', { name: 'Registrar ingreso recibido' })
    .click();
  await page.getByRole('button', { name: 'Confirmar recepción' }).click();

  await expect(
    page.getByText('Ingreso registrado como recibido.'),
  ).toBeVisible();
  await expect(
    page.getByText('Este ingreso ya fue registrado como recibido.'),
  ).toBeVisible();
  await expect(page.getByText('Recibido').first()).toBeVisible();

  await page.getByRole('link', { name: 'Mis ingresos' }).click();
  await expect(page).toHaveURL(/\/incomes/);
  await expect(page.getByText('Ingreso por recibir E2E')).toBeVisible();
  await chooseOption(page, /Estado/, 'Recibidos');
  await expect(page).toHaveURL(/state=received/);
  await expect(
    page.getByRole('link', { name: 'Ver detalle: Ingreso por recibir E2E' }),
  ).toBeVisible();

  await page
    .getByRole('navigation', { name: 'Navegación principal' })
    .getByRole('link', { name: 'Inicio' })
    .click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(
    page.getByRole('region', { name: 'Agenda semanal' }).getByRole('link', {
      name: /Ingreso por recibir E2E.*Recibido.*\$300\.000/,
    }),
  ).toBeVisible();
});

test('ends recurrence without removing the received income', async ({
  page,
}) => {
  await registerUser(page, 'recurrence');
  await page.goto('/incomes/new');
  await page
    .getByRole('textbox', { name: /Nombre del ingreso/ })
    .fill('Serie E2E');
  await fillDate(page, 'Fecha prevista de recepción', todayInBogota());
  await page.getByRole('textbox', { name: /^Importe/ }).fill('200000');
  await page.getByRole('radio', { name: /^Recurrente/ }).press('Space');
  await chooseOption(page, /Frecuencia/, 'Semanal');
  await page
    .getByRole('checkbox', { name: /Ya recibí este dinero/ })
    .press('Space');
  await page.getByRole('button', { name: 'Crear ingreso' }).click();
  await expect(page).toHaveURL(/\/incomes$/);
  await chooseOption(page, /Estado/, 'Recibidos');
  await expect(page).toHaveURL(/state=received/);
  await expect(
    page.getByRole('link', { name: 'Ver detalle: Serie E2E' }),
  ).toHaveCount(1);
  await page.getByRole('link', { name: 'Ver detalle: Serie E2E' }).click();
  await page.getByRole('button', { name: 'Finalizar recurrencia' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Finalizar recurrencia' })
    .click();
  await expect(
    page.getByRole('button', { name: 'Finalizar recurrencia' }),
  ).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('Serie E2E', { exact: true })).toHaveCount(1);
  await expect(
    page.getByText('Este ingreso ya fue registrado como recibido.', {
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Más acciones' }).click();
  await page.getByRole('menuitem', { name: 'Eliminar ingreso' }).click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByRole('checkbox').press('Space');
  await dialog.getByRole('button', { name: 'Eliminar ingreso' }).click();
  await expect(page).toHaveURL(/\/incomes\?state=received$/);
  await expect(page.getByText('Serie E2E', { exact: true })).toHaveCount(0);
});

test('a hidden category stays on its existing income but is not offered for new incomes', async ({
  page,
}) => {
  await registerUser(page, 'category');
  await page.goto('/incomes/new');
  await page
    .getByRole('textbox', { name: /Nombre del ingreso/ })
    .fill('Referencia histórica');
  await fillDate(page, 'Fecha prevista de recepción', todayInBogota());
  await page.getByRole('radio', { name: /^Único/ }).press('Space');
  await page.getByRole('textbox', { name: /^Importe/ }).fill('100');
  await chooseOption(page, /Categoría/, 'Salario');
  await page.getByRole('button', { name: 'Crear ingreso' }).click();
  await page
    .getByRole('link', { name: 'Ver detalle: Referencia histórica' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Referencia histórica' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Más acciones' }).click();
  await page.getByRole('menuitem', { name: 'Editar ingreso' }).click();
  await expect(page).toHaveURL(/\/incomes\/[0-9a-f-]+\/edit$/);
  const editUrl = page.url();
  await page.goto('/settings/categories');
  await page.getByRole('tab', { name: 'Ingresos', exact: true }).click();
  await page.getByRole('button', { name: 'Ocultar Salario' }).click();
  await expect(
    page.getByRole('button', { name: 'Mostrar Salario' }),
  ).toBeVisible();
  await page.goto('/incomes/new');
  await page.getByRole('button', { name: /Categoría/ }).click();
  await expect(page.getByRole('listbox')).toBeVisible();
  await expect(page.getByRole('option', { name: 'Salario' })).toHaveCount(0);
  await page.goto(editUrl);
  await expect(
    page.getByRole('button', { name: /Categoría.*Salario|Salario.*Categoría/ }),
  ).toBeVisible();
});
