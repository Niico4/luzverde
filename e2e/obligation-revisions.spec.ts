import { expect, test } from '@playwright/test';

import { addDays, todayInBogota } from '../src/lib/dates';
import { chooseOption, fillDate, registerUser } from './helpers';

test('keeps a stale account edit and requires an explicit reload', async ({
  page,
  context,
}) => {
  await registerUser(page, 'account-revision-edit');
  await page.goto('/accounts/new');
  await page
    .getByRole('textbox', { name: /Nombre de la cuenta/ })
    .fill('Cuenta original');
  await page.getByRole('textbox', { name: /Importe total/ }).fill('100');
  await fillDate(page, 'Fecha límite de pago', addDays(todayInBogota(), 3));
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]+$/);
  const detail = new URL(page.url()).pathname;
  await page.goto(`${detail}/edit`);
  const draft = page.getByRole('textbox', { name: /Notas adicionales/ });
  await draft.fill('Mi propuesta pendiente');

  const editor = await context.newPage();
  await editor.goto(`${detail}/edit`);
  await editor
    .getByRole('textbox', { name: /Nombre de la cuenta/ })
    .fill('Cuenta vigente');
  await editor.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(editor).toHaveURL(detail);
  await editor.close();

  const save = page.getByRole('button', { name: 'Guardar cambios' });
  await save.click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'La cuenta cambió' }),
  ).toBeVisible();
  await expect(draft).toHaveValue('Mi propuesta pendiente');
  await expect(save).toBeDisabled();
  await expect(
    page.getByRole('link', { name: 'Consultar versión vigente' }),
  ).toHaveAttribute('href', detail);
  await page
    .getByRole('button', { name: 'Descartar borrador y recargar' })
    .click();
  await expect(
    page.getByRole('textbox', { name: /Nombre de la cuenta/ }),
  ).toHaveValue('Cuenta vigente');
  await expect(draft).toHaveValue('');
});

test('does not reuse an obsolete account delete confirmation', async ({
  page,
  context,
}) => {
  await registerUser(page, 'account-revision-delete');
  await page.goto('/accounts/new');
  await page
    .getByRole('textbox', { name: /Nombre de la cuenta/ })
    .fill('Eliminar cuenta');
  await page.getByRole('textbox', { name: /Importe total/ }).fill('100');
  await fillDate(page, 'Fecha límite de pago', addDays(todayInBogota(), 3));
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]+$/);
  const detail = new URL(page.url()).pathname;
  await page.getByRole('button', { name: 'Más acciones' }).click();
  await page.getByRole('menuitem', { name: 'Eliminar cuenta' }).click();
  const dialog = page.getByRole('alertdialog');

  const editor = await context.newPage();
  await editor.goto(`${detail}/edit`);
  await editor
    .getByRole('textbox', { name: /Nombre de la cuenta/ })
    .fill('Cuenta revisada');
  await editor.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(editor).toHaveURL(detail);
  await editor.close();

  await dialog.getByRole('button', { name: 'Eliminar cuenta' }).click();
  await expect(dialog.getByRole('alert')).toContainText(
    'La cuenta cambió desde que abriste la confirmación',
  );
  await expect(
    dialog.getByRole('button', { name: 'Eliminar cuenta' }),
  ).toBeDisabled();
  await dialog
    .getByRole('button', {
      name: 'Descartar confirmación y recargar versión vigente',
    })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Cuenta revisada' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Más acciones' }).click();
  await page.getByRole('menuitem', { name: 'Eliminar cuenta' }).click();
  await expect(
    page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Eliminar cuenta' }),
  ).toBeEnabled();
});

test('preserves a proposed reschedule after conflict but blocks its old confirmation', async ({
  page,
  context,
}) => {
  await registerUser(page, 'account-revision-reschedule');
  await page.goto('/accounts/new');
  await page
    .getByRole('textbox', { name: /Nombre de la cuenta/ })
    .fill('Plazo inicial');
  await page.getByRole('textbox', { name: /Importe total/ }).fill('100');
  await fillDate(page, 'Fecha límite de pago', addDays(todayInBogota(), 3));
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]+$/);
  const detail = new URL(page.url()).pathname;
  await page.getByRole('button', { name: 'Reprogramar', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Reprogramar cuenta' });
  const proposed = addDays(todayInBogota(), 12);
  await fillDate(page, 'Nueva fecha de vencimiento', proposed);
  await dialog
    .getByRole('textbox', { name: 'Motivo' })
    .fill('Propuesta pendiente');

  const editor = await context.newPage();
  await editor.goto(`${detail}/edit`);
  await editor
    .getByRole('textbox', { name: /Nombre de la cuenta/ })
    .fill('Plazo revisado');
  await editor.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(editor).toHaveURL(detail);
  await editor.close();

  await dialog.getByRole('button', { name: 'Confirmar' }).click();
  await expect(dialog.getByRole('alert')).toContainText('La cuenta cambió');
  await expect(dialog.getByRole('textbox', { name: 'Motivo' })).toHaveValue(
    'Propuesta pendiente',
  );
  await expect(
    dialog.getByRole('button', { name: 'Confirmar' }),
  ).toBeDisabled();
  await dialog
    .getByRole('button', { name: 'Descartar propuesta y recargar' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Plazo revisado' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Reprogramar', exact: true }).click();
  await fillDate(page, 'Nueva fecha de vencimiento', proposed);
  await page
    .getByRole('dialog', { name: 'Reprogramar cuenta' })
    .getByRole('button', { name: 'Confirmar' })
    .click();
  await expect(
    page
      .getByRole('region', { name: 'Historial de reprogramaciones' })
      .getByRole('listitem'),
  ).toHaveCount(1);
});

test('keeps the credit draft when another edit changed its revision', async ({
  page,
  context,
}) => {
  await registerUser(page, 'credit-revision-edit');
  await page.goto('/credits/new');
  await page
    .getByRole('textbox', { name: /Nombre del crédito/ })
    .fill('Crédito inicial');
  await page
    .getByRole('radio', { name: /^Quiero calcular mis cuotas/ })
    .press('Space');
  await page.getByRole('textbox', { name: /Importe del crédito/ }).fill('100');
  await page.getByRole('textbox', { name: /Tasa de interés/ }).fill('0');
  await chooseOption(page, /Tipo de tasa\*$/, 'Efectiva anual (EA)');
  await chooseOption(page, /Número de cuotas\*$/, 'Otro plazo');
  await page.getByRole('textbox', { name: /^Cuotas personalizadas/ }).fill('2');
  await fillDate(page, 'Fecha de inicio', addDays(todayInBogota(), -1));
  await fillDate(page, 'Primer vencimiento', todayInBogota());
  await page
    .getByRole('button', { name: 'Crear crédito', exact: true })
    .click();
  await expect(page).toHaveURL(/\/credits\/[0-9a-f-]+$/);
  const detail = new URL(page.url()).pathname;
  await page.goto(`${detail}/edit`);
  const title = page.getByRole('textbox', { name: /Nombre del crédito/ });
  await title.fill('Borrador del crédito');

  const editor = await context.newPage();
  await editor.goto(`${detail}/edit`);
  await editor
    .getByRole('textbox', { name: /Nombre del crédito/ })
    .fill('Crédito vigente');
  await editor.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(editor).toHaveURL(detail);
  await editor.close();

  const save = page.getByRole('button', { name: 'Guardar cambios' });
  await save.click();
  await expect(
    page.getByRole('form', { name: 'Datos del crédito' }).getByRole('alert'),
  ).toContainText('Este crédito cambió');
  await expect(title).toHaveValue('Borrador del crédito');
  await expect(save).toBeDisabled();
  await page
    .getByRole('button', { name: 'Descartar borrador y recargar' })
    .click();
  await expect(title).toHaveValue('Crédito vigente');
});

test('replays an uncertain reschedule once with its original request', async ({
  page,
}) => {
  await registerUser(page, 'account-revision-replay');
  await page.goto('/accounts/new');
  await page
    .getByRole('textbox', { name: /Nombre de la cuenta/ })
    .fill('Reintento');
  await page.getByRole('textbox', { name: /Importe total/ }).fill('100');
  await fillDate(page, 'Fecha límite de pago', addDays(todayInBogota(), 3));
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]+$/);
  await page.getByRole('button', { name: 'Reprogramar', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Reprogramar cuenta' });
  await fillDate(
    page,
    'Nueva fecha de vencimiento',
    addDays(todayInBogota(), 8),
  );
  await dialog
    .getByRole('textbox', { name: 'Motivo' })
    .fill('Confirmación incierta');

  let requests = 0;
  await page.route('**/accounts/*', async (route) => {
    if (!route.request().headers()['next-action']) return route.continue();
    requests++;
    if (requests === 1) {
      const response = await route.fetch();
      expect(response.ok()).toBe(true);
      await route.abort();
      return;
    }
    await route.continue();
  });

  await dialog.getByRole('button', { name: 'Confirmar' }).click();
  await expect(dialog.getByRole('alert')).toContainText(
    'No pudimos confirmar la reprogramación',
  );
  await expect(dialog.getByRole('textbox', { name: 'Motivo' })).toHaveValue(
    'Confirmación incierta',
  );
  await dialog.getByRole('button', { name: 'Reintentar' }).click();
  await expect(dialog).toBeHidden();
  await expect(
    page
      .getByRole('region', { name: 'Historial de reprogramaciones' })
      .getByRole('listitem'),
  ).toHaveCount(1);
  expect(requests).toBe(2);
});
