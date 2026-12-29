import { expect, test } from '@playwright/test';

import { localAuthEmailLink, registerUser, signOut } from './helpers';

test('changes a password only after opening the recovery email and signs in with the new password', async ({
  page,
  baseURL,
  browser,
}) => {
  expect(new URL(baseURL ?? '').hostname).toBe('127.0.0.1');
  const { email } = await registerUser(page, 'recover-e2e');
  await page.goto('/reset-password');
  await expect(page).toHaveURL(/\/dashboard$/);
  await signOut(page);
  await page.goto('/forgot-password');
  await page.getByLabel('Correo electrónico', { exact: true }).fill(email);
  await page.getByRole('button', { name: 'Solicitar enlace' }).click();
  await expect(
    page.getByRole('heading', { name: 'Revisa tu correo' }),
  ).toBeVisible();
  const link = await localAuthEmailLink(page, email, 'recovery');
  await page.goto(link);
  await expect(page).toHaveURL(/\/reset-password$/);
  const hasMarker = async () =>
    (await page.context().cookies()).some(
      (cookie) => cookie.name === 'luzverde-recovery' && cookie.httpOnly,
    );
  expect(await hasMarker()).toBe(true);
  const marker = (await page.context().cookies()).find(
    (cookie) => cookie.name === 'luzverde-recovery',
  );
  if (!marker)
    throw new Error('Falta el marcador de recuperación de la cuenta de prueba');
  const other = await browser.newContext({ baseURL });
  try {
    const otherPage = await other.newPage();
    await registerUser(otherPage, 'recover-other');
    await other.addCookies([marker]);
    await otherPage.goto('/reset-password');
    await expect(otherPage).toHaveURL(/\/dashboard$/);
    await expect(
      otherPage.getByRole('button', { name: 'Guardar contraseña' }),
    ).toHaveCount(0);
  } finally {
    await other.close();
  }
  const password = 'NuevaLuzVerde456';
  await page.getByLabel('Nueva contraseña', { exact: true }).fill(password);
  await page.getByLabel('Confirmar contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  expect(await hasMarker()).toBe(false);
  await signOut(page);
  const login = page.getByRole('button', {
    name: 'Iniciar sesión',
    exact: true,
  });
  // Wait for the client form to handle validation before filling it; typing
  // into the server-rendered input during hydration can lose the email.
  await login.click();
  const loginEmail = page.getByLabel('Correo electrónico', { exact: true });
  await expect(loginEmail).toHaveAttribute('aria-invalid', 'true');
  await loginEmail.fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await expect(loginEmail).toHaveValue(email);
  await login.click();
  await expect(page.getByRole('heading', { name: 'Tu semana' })).toBeVisible();
});
