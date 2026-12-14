import { expect, test } from '@playwright/test';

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
  await page
    .getByRole('navigation', { name: 'Información legal' })
    .getByRole('link', { name: 'Política de privacidad' })
    .click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Política de privacidad',
  );
  await page.getByRole('link', { name: 'Términos de uso' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Términos de uso',
  );
  await page.getByRole('link', { name: 'LuzVerde', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
});
