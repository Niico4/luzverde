import { expect, test } from '@playwright/test';

test('consent requires three explicit declarations and focuses the first missing one', async ({
  page,
}) => {
  await page.goto('/register');
  const boxes = page.getByRole('checkbox');
  await expect(boxes).toHaveCount(3);
  for (const box of await boxes.all()) {
    await expect(box).not.toBeChecked();
    await expect(box).toHaveAttribute('aria-required', 'true');
  }
  const submit = page.getByRole('button', { name: 'Aceptar y continuar' });
  await submit.click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Debes confirmar' }),
  ).toBeVisible();
  await expect(boxes.nth(0)).toBeFocused();
  await boxes.nth(0).press('Space');
  await boxes.nth(1).press('Space');
  await submit.click();
  await expect(boxes.nth(2)).toBeFocused();
  await boxes.nth(2).press('Space');
  await boxes.nth(1).press('Space');
  await submit.click();
  await expect(boxes.nth(1)).toBeFocused();
  await boxes.nth(1).press('Space');
  await submit.click();
  await expect(page.getByLabel('Nombre', { exact: true })).toBeVisible();
});

test('public entry points and legal notices are accessible without an account', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Ten claro lo que viene.',
  );
  await expect(
    page.getByRole('link', { name: 'Iniciar sesión' }),
  ).toHaveAttribute('href', '/login');
  await page.getByRole('link', { name: 'Crear mi cuenta gratis' }).click();
  await expect(page).toHaveURL(/\/register$/);
  await expect(page.getByRole('checkbox')).toHaveCount(3);
  await page.getByRole('button', { name: 'Aceptar y continuar' }).click();
  await expect(page.getByLabel('Nombre', { exact: true })).toHaveCount(0);
  const popup = page.waitForEvent('popup');
  await page
    .getByRole('link', { name: 'política de privacidad', exact: true })
    .click();
  const legal = await popup;
  await expect(legal).toHaveURL(/\/privacy$/);
  await expect(page).toHaveURL(/\/register$/);
  await expect(legal.getByRole('heading', { level: 1 })).toContainText(
    'Política de privacidad',
  );
  await legal.getByRole('link', { name: 'Términos de uso' }).click();
  await expect(legal.getByRole('heading', { level: 1 })).toHaveText(
    'Términos de uso',
  );
  await legal.getByRole('link', { name: 'LuzVerde', exact: true }).click();
  await expect(legal).toHaveURL(/\/$/);
});
