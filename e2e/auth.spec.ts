import { expect, test } from '@playwright/test';

import { registerUser, signOut, uniqueEmail } from './helpers';

test('callback errors offer the appropriate form without exposing provider messages', async ({
  page,
}) => {
  await page.goto('/auth/callback?error=provider-detail&next=/reset-password');
  await expect(page).toHaveURL(/\/forgot-password\?error=callback$/);
  await expect(page.getByRole('alert')).toContainText('Solicita uno nuevo');
  await expect(page.getByText('provider-detail')).toHaveCount(0);
  await page.getByRole('link', { name: 'Volver a iniciar sesión' }).click();
  await expect(
    page.getByText('No pudimos completar la autenticación.'),
  ).toHaveCount(0);
  await page.goto('/login?logout=unconfirmed&error=callback');
  await expect(
    page.getByRole('alert').filter({ hasText: 'Vuelve a iniciar sesión' }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('alert')
      .filter({ hasText: 'Cierre de sesión no confirmado' }),
  ).toBeVisible();
  await page.goto('/login?error=provider-detail');
  await expect(page.getByText('provider-detail')).toHaveCount(0);
  await expect(
    page.getByText(/No pudimos completar la autenticación/),
  ).toHaveCount(0);
});

test('unauthenticated visitors are redirected to login', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login/);
});

test('recovery callback notice survives a failed request and stays dismissed after success', async ({
  page,
}) => {
  await page.goto('/forgot-password?error=callback');
  const notice = page
    .getByRole('alert')
    .filter({ hasText: 'Solicita uno nuevo' });
  await page
    .getByLabel('Correo electrónico', { exact: true })
    .fill(uniqueEmail('recover'));
  const submit = page.getByRole('button', { name: 'Solicitar enlace' });
  await page.route(
    '**/forgot-password?error=callback',
    (route) => route.abort(),
    { times: 1 },
  );
  await submit.click();
  await expect(
    page
      .getByText('No pudimos completar la solicitud. Inténtalo nuevamente.')
      .first(),
  ).toBeVisible();
  await expect(notice).toBeVisible();
  await submit.click();
  await expect(
    page.getByRole('heading', { name: 'Revisa tu correo' }),
  ).toBeVisible();
  await expect(notice).toHaveCount(0);
  await page.getByRole('button', { name: 'Cambiar correo' }).click();
  await expect(submit).toBeVisible();
  await expect(notice).toHaveCount(0);
});

test('callback failures with an active session preserve access without exposing guest forms', async ({
  page,
}) => {
  await registerUser(page, 'callback');
  await page.goto(
    '/auth/callback?error=provider-detail&next=/settings/profile',
  );
  await expect(page).toHaveURL(/\/auth\/error$/);
  await expect(
    page.getByRole('heading', {
      name: 'No pudimos completar la autenticación',
    }),
  ).toBeVisible();
  await expect(page.getByText('provider-detail')).toHaveCount(0);
  await page.getByRole('link', { name: 'Ir a mi perfil' }).click();
  await expect(page).toHaveURL(/\/settings\/profile$/);
  await page.goto('/auth/callback?error=provider-detail&next=/reset-password');
  await expect(page).toHaveURL(/\/auth\/error\?flow=recovery$/);
  await expect(
    page.getByRole('heading', { name: /enlace de recuperación/ }),
  ).toBeVisible();
  await expect(page.getByLabel('Nueva contraseña')).toHaveCount(0);
  for (const path of ['/reset-password', '/login', '/forgot-password']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/dashboard$/);
  }
});

test('register, sign out and sign back in', async ({ page }) => {
  const { email, password } = await registerUser(page, 'auth');

  await page.goto('/settings');
  const reminders = page.getByRole('switch', {
    name: 'Recordatorios por correo',
  });
  await expect(reminders).toBeChecked();
  await reminders.focus();
  await reminders.press('Space');
  await expect(reminders).not.toBeChecked();
  await expect(
    page.getByText('Recordatorios por correo desactivados.'),
  ).toBeVisible();
  await page.reload();
  await expect(reminders).not.toBeChecked();
  await signOut(page);

  const login = page.getByRole('button', {
    name: 'Iniciar sesión',
    exact: true,
  });
  await expect(login).toBeEnabled();
  await page.getByLabel('Correo electrónico', { exact: true }).fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await login.click();

  await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
  await expect(page.getByRole('heading', { name: 'Tu semana' })).toBeVisible();
});
