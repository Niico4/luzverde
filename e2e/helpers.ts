import { expect, type Page } from '@playwright/test';

export async function chooseOption(page: Page, label: RegExp, option: string) {
  await page.getByRole('button', { name: label }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

export async function fillDate(page: Page, label: string, date: string) {
  const [year, month, day] = date.split('-');
  if (!year || !month || !day) throw new Error(`Fecha ISO inválida: ${date}`);
  for (const [segment, value] of [
    ['año', year],
    ['mes', month],
    ['día', day],
  ] as const) {
    const field = page.getByRole('spinbutton', {
      name: new RegExp(`^${segment}, ${label}`),
    });
    await field.pressSequentially(value);
    await expect(field).toHaveAttribute('aria-valuenow', String(Number(value)));
  }
}

export function uniqueEmail(prefix: string): string {
  const stamp = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${stamp}-${random}@example.com`;
}

export async function registerUser(page: Page, prefix = 'e2e') {
  const email = uniqueEmail(prefix);
  const password = 'LuzVerde123';

  await page.goto('/register');
  const declarations = page.getByRole('checkbox');
  await expect(declarations).toHaveCount(3);
  for (const box of await declarations.all()) {
    await expect(box).not.toBeChecked();
    await box.press('Space');
    await expect(box).toBeChecked();
  }
  await page.getByRole('button', { name: 'Aceptar y continuar' }).click();
  await page.getByLabel('Nombre', { exact: true }).fill('E2E');
  await page.getByLabel('Apellido').fill('Prueba');
  await page.getByLabel('Correo electrónico', { exact: true }).fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByLabel('Confirmar contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Crear cuenta' }).click();

  const confirmation = page.getByRole('heading', {
    name: 'Revisa tu correo',
    exact: true,
  });
  await expect(
    confirmation.or(page.getByRole('heading', { name: 'Tu semana' })),
  ).toBeVisible({ timeout: 20000 });
  if (await confirmation.isVisible()) {
    await page.goto(await localAuthEmailLink(page, email, 'signup'));
  }

  await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
  await expect(page.getByRole('heading', { name: 'Tu semana' })).toBeVisible();

  return { email, password };
}

export async function localAuthEmailLink(
  page: Page,
  email: string,
  flow: 'signup' | 'recovery',
) {
  const mailpit = new URL(
    process.env.PLAYWRIGHT_MAILPIT_URL ?? 'http://127.0.0.1:54324',
  );
  const authOrigin = new URL(
    process.env.PLAYWRIGHT_AUTH_URL ?? 'http://127.0.0.1:54321',
  );
  const app = new URL(page.url());
  if (
    [mailpit, authOrigin, app].some(({ hostname }) => hostname !== '127.0.0.1')
  ) {
    throw new Error('Los fixtures de confirmación requieren servicios locales');
  }
  let link = '';
  await expect
    .poll(
      async () => {
        const inbox = await page.request.get(
          new URL('/api/v1/search', mailpit).href,
          {
            params: { query: `to:${email}` },
          },
        );
        const { messages } = await inbox.json();
        if (!messages.length) return false;
        const response = await page.request.get(
          new URL(`/api/v1/message/${messages[0].ID}`, mailpit).href,
        );
        const { HTML } = await response.json();
        const href = await page.evaluate(
          ({ body, selector }) =>
            new DOMParser()
              .parseFromString(body, 'text/html')
              .querySelector(selector)
              ?.getAttribute('href'),
          {
            body: HTML as string,
            selector:
              flow === 'signup'
                ? 'a[href*="/auth/v1/verify"]'
                : 'a[href*="/auth/callback"]',
          },
        );
        if (!href) return false;
        const url = new URL(href);
        if (
          flow === 'signup'
            ? url.origin !== authOrigin.origin ||
              url.pathname !== '/auth/v1/verify'
            : url.origin !== app.origin ||
              url.pathname !== '/auth/callback' ||
              url.searchParams.get('type') !== 'recovery' ||
              !url.searchParams.get('token_hash')
        )
          throw new Error('Destino de correo inesperado');
        link = url.href;
        return true;
      },
      { timeout: 15000 },
    )
    .toBe(true);
  return link;
}

export async function signOut(page: Page) {
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
}
