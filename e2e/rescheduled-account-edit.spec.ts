import { expect, test } from '@playwright/test';

import { addDays, formatDateLong, todayInBogota } from '../src/lib/dates';
import { fillDate, registerUser, signOut } from './helpers';

test('allows only descriptive edits to a rescheduled account without payments', async ({
  page,
}) => {
  await registerUser(page, 'rescheduled-edit');
  await page.goto('/accounts/new');
  const title = page.getByRole('textbox', { name: /Nombre de la cuenta/ });
  const amount = page.getByRole('textbox', { name: /Importe total/ });
  const dueDate = addDays(todayInBogota(), 2);
  const newDueDate = addDays(dueDate, 7);
  await title.fill('Cuenta original');
  await amount.fill('100');
  await fillDate(page, 'Fecha límite de pago', dueDate);
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]+$/);
  const accountUrl = page.url();

  await page.goto(`${accountUrl}/edit`);
  await amount.fill('120');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page).toHaveURL(accountUrl);
  await page.getByRole('button', { name: 'Reprogramar', exact: true }).click();
  const reschedule = page.getByRole('dialog', { name: 'Reprogramar cuenta' });
  await fillDate(page, 'Nueva fecha de vencimiento', newDueDate);
  await reschedule
    .getByRole('textbox', { name: 'Motivo' })
    .fill('Acuerdo original');
  await reschedule.getByRole('button', { name: 'Confirmar' }).click();
  const history = page.getByRole('region', {
    name: 'Historial de reprogramaciones',
  });
  await expect(history).toContainText('Acuerdo original');

  await page.getByRole('button', { name: 'Más acciones' }).click();
  await page.getByRole('menuitem', { name: 'Editar cuenta' }).click();
  await expect(page).toHaveURL(`${accountUrl}/edit`);
  await expect(
    page.getByRole('radio', { name: /^Cuenta por cobrar/ }),
  ).toBeDisabled();
  await expect(amount).toHaveAttribute('readonly', '');
  await title.fill('Cuenta editada');
  await page
    .getByRole('textbox', { name: /Notas adicionales/ })
    .fill('Nota nueva');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page).toHaveURL(accountUrl);
  await expect(
    page.getByRole('heading', { name: 'Cuenta editada' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: '$120,00' })).toBeVisible();
  await expect(page.getByText(/Cuenta por pagar ·/)).toBeVisible();
  await expect(history.getByRole('listitem')).toHaveCount(1);
  await expect(history).toContainText('Acuerdo original');
  await expect(history).toContainText(formatDateLong(dueDate));
  await expect(history).toContainText(formatDateLong(newDueDate));

  await page.getByRole('button', { name: 'Registrar pago' }).click();
  const payment = page.getByRole('dialog', { name: 'Registrar pago' });
  await payment.getByRole('textbox', { name: /Importe del pago/ }).fill('1');
  await payment.getByRole('button', { name: 'Confirmar' }).click();
  await expect(payment).toBeHidden();
  await page.goto(`${accountUrl}/edit`);
  await expect(page.getByText('Esta cuenta no se puede editar')).toBeVisible();

  await signOut(page);
  await registerUser(page, 'rescheduled-edit-other');
  await page.goto(`${accountUrl}/edit`);
  await expect(title).toHaveCount(0);
  await expect(page.getByText('Cuenta editada')).toHaveCount(0);
});
