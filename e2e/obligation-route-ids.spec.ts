import { expect, test } from '@playwright/test';

import { addDays, todayInBogota } from '../src/lib/dates';
import { chooseOption, fillDate, registerUser, signOut } from './helpers';

test('detail and edit routes show not-found for malformed and missing IDs', async ({
  page,
}) => {
  await registerUser(page, 'obligation-route-ids');

  for (const collection of ['accounts', 'credits']) {
    for (const id of ['not-a-uuid', '00000000-0000-0000-0000-000000000001']) {
      for (const suffix of ['', '/edit']) {
        const response = await page.goto(`/${collection}/${id}${suffix}`);
        // The app loading boundary can stream before Next resolves notFound().
        expect([200, 404], `${collection}/${id}${suffix}`).toContain(
          response?.status(),
        );
        await expect(
          page.getByRole('heading', { name: 'No encontramos esta página' }),
        ).toBeVisible();
        await expect(
          page.locator('meta[name="robots"][content*="noindex"]').first(),
        ).toBeAttached();
      }
    }
  }
});

test('another user cannot read or edit obligations or see their titles in metadata', async ({
  page,
}) => {
  await registerUser(page, 'obligation-route-owner');
  const today = todayInBogota();
  const accountTitle = 'Cuenta privada del titular';
  const creditTitle = 'Crédito privado del titular';

  await page.goto('/accounts/new');
  await page
    .getByRole('textbox', { name: /Nombre de la cuenta/ })
    .fill(accountTitle);
  await page.getByRole('textbox', { name: /Importe total/ }).fill('100');
  await fillDate(page, 'Fecha límite de pago', today);
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]+$/);
  await expect(page).toHaveTitle(new RegExp(accountTitle));
  const accountUrl = page.url();

  await page.goto('/credits/new');
  await page
    .getByRole('textbox', { name: /Nombre del crédito/ })
    .fill(creditTitle);
  await page.getByRole('textbox', { name: /Valor de cada cuota/ }).fill('100');
  await chooseOption(page, /Número de cuotas\*$/, 'Otro plazo');
  await page.getByRole('textbox', { name: /^Cuotas personalizadas/ }).fill('1');
  await fillDate(page, 'Fecha de inicio', addDays(today, -1));
  await fillDate(page, 'Primer vencimiento', today);
  await page
    .getByRole('button', { name: 'Crear crédito', exact: true })
    .click();
  await expect(page).toHaveURL(/\/credits\/[0-9a-f-]+$/);
  await expect(page).toHaveTitle(new RegExp(creditTitle));
  const creditUrl = page.url();

  await signOut(page);
  await registerUser(page, 'obligation-route-other');
  for (const [url, title] of [
    [accountUrl, accountTitle],
    [creditUrl, creditTitle],
  ] as const) {
    for (const suffix of ['', '/edit']) {
      await page.goto(`${url}${suffix}`);
      await expect(
        page.getByRole('heading', { name: 'No encontramos esta página' }),
      ).toBeVisible();
      await expect(page.getByText(title, { exact: true })).toHaveCount(0);
      await expect(page).not.toHaveTitle(new RegExp(title));
    }
  }
});
