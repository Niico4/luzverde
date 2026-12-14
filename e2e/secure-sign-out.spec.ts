import { writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

import { registerUser, signOut } from './helpers';

declare global {
  interface Window {
    recordSignOutWarning(text: string): Promise<void>;
  }
}

const warning = 'Cierre de sesión no confirmado';
const toastTitle = 'No pudimos confirmar el cierre de sesión.';
const noticeCookie = 'luzverde-logout-unconfirmed';

test('account menu replaces the private page and clears browser auth cookies', async ({
  page,
}) => {
  await registerUser(page, 'sec01b');
  await page.goto('/dashboard/metrics');
  await expect(
    page.getByText('Saldo registrado', { exact: true }),
  ).toBeVisible();
  const authCookies = async () =>
    (await page.context().cookies()).filter(({ name }) =>
      /^sb-.*-auth-token(?:\.\d+)?$/.test(name),
    );
  expect((await authCookies()).length).toBeGreaterThan(0);
  const observedWarnings: string[] = [];
  await page.exposeFunction('recordSignOutWarning', (text: string) => {
    observedWarnings.push(text);
  });
  await page.evaluate((title) => {
    const observer = new MutationObserver(() => {
      if (!document.body.textContent?.includes(title)) return;
      observer.disconnect();
      void window.recordSignOutWarning(title);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }, toastTitle);
  await page.getByRole('button', { name: /Menú de cuenta/ }).click();
  await page.getByRole('menuitem', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText(warning)).toHaveCount(0);
  await expect(page.getByText(toastTitle)).toHaveCount(0);
  expect(await authCookies()).toHaveLength(0);
  await page.goBack();
  await expect(
    page.getByRole('button', { name: 'Iniciar sesión', exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Saldo registrado', { exact: true })).toHaveCount(
    0,
  );
  expect(
    observedWarnings,
    'even a transient warning misreports a successful logout',
  ).toEqual([]);
});

test('a lost action request hides private content until session verification', async ({
  page,
}) => {
  await registerUser(page, 'sec01b-transport');
  let release!: () => void;
  const paused = new Promise<void>((resolve) => {
    release = resolve;
  });
  let requests = 0;
  await page.route('**/dashboard', async (route) => {
    if (!route.request().headers()['next-action']) return route.continue();
    requests++;
    await paused;
    await route.abort();
  });
  try {
    await page.getByRole('button', { name: /Menú de cuenta/ }).click();
    await page.getByRole('menuitem', { name: 'Cerrar sesión' }).click();
    await expect(
      page.getByRole('button', { name: 'Cerrando sesión' }),
    ).toBeDisabled();
    expect(requests).toBe(1);
  } finally {
    release();
  }
  await expect(page.getByText(toastTitle)).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Menú de cuenta/ }),
  ).toHaveCount(0);
  await expect(page).toHaveURL(/\/dashboard$/);
  expect(
    (await page.context().cookies()).some(({ name }) => name === noticeCookie),
  ).toBe(false);
  expect(requests).toBe(1);
  await page.getByRole('link', { name: 'Verificar sesión' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('login renders the informational warning only on request in mobile and desktop', async ({
  page,
}) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/login?logout=unconfirmed');
    await expect(
      page.getByRole('alert').filter({ hasText: warning }),
    ).toHaveCount(1);
    await expect(
      page.getByRole('button', { name: 'Iniciar sesión', exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await page.goto('/login');
    await expect(page.getByText(warning)).toHaveCount(0);
  }
});

test('settings uses the same logout flow without a warning on success', async ({
  page,
  baseURL,
}) => {
  await registerUser(page, 'sec01b-settings');
  if (!baseURL) throw new Error('Playwright baseURL is required.');
  await page
    .context()
    .addCookies([
      { name: noticeCookie, value: '1', url: baseURL, httpOnly: true },
    ]);
  await signOut(page);
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText(warning)).toHaveCount(0);
  await expect(page.getByText(toastTitle)).toHaveCount(0);
  expect(
    (await page.context().cookies()).some(({ name }) => name === noticeCookie),
  ).toBe(false);
  expect(
    (await page.context().cookies()).filter(({ name }) =>
      /^sb-.*-auth-token(?:\.\d+)?$/.test(name),
    ),
  ).toHaveLength(0);
});

test('an expired notice cookie no longer shows an alert', async ({
  page,
  baseURL,
}) => {
  if (!baseURL) throw new Error('Playwright baseURL is required.');
  const addNotice = (expires: number) =>
    page.context().addCookies([
      {
        name: noticeCookie,
        value: '1',
        url: baseURL,
        httpOnly: true,
        expires,
      },
    ]);
  const now = Math.floor(Date.now() / 1000);
  await addNotice(now + 300);
  await page.goto('/login');
  await expect(
    page.getByRole('alert').filter({ hasText: warning }),
  ).toHaveCount(1);
  await addNotice(now - 1);
  await page.reload();
  await expect(
    page.getByRole('alert').filter({ hasText: warning }),
  ).toHaveCount(0);
});

test('a navigation without a new document does not restore private content', async ({
  page,
}) => {
  await registerUser(page, 'sec01b-navigation');
  await page.goto('/dashboard/metrics');
  const balance = page.getByText('Saldo registrado', { exact: true });
  await expect(balance).toBeVisible();

  let actions = 0;
  page.on('request', (request) => {
    if (request.headers()['next-action']) actions++;
  });
  // A navigation response of 204 leaves the current document in place in Chromium.
  const noDocument = page.waitForResponse(
    (response) =>
      response.url().endsWith('/login') &&
      response.request().isNavigationRequest() &&
      response.status() === 204,
  );
  await page.route('**/login', async (route) => {
    if (route.request().isNavigationRequest())
      await route.fulfill({ status: 204 });
    else await route.fallback();
  });

  await page.getByRole('button', { name: /Menú de cuenta/ }).click();
  await page.getByRole('menuitem', { name: 'Cerrar sesión' }).click();
  await noDocument;
  const recovery = page.getByRole('heading', { name: 'Saliendo de tu cuenta' });
  const login = page.getByRole('button', {
    name: 'Iniciar sesión',
    exact: true,
  });
  await expect(recovery.or(login).first()).toBeVisible();
  await expect(balance).toHaveCount(0);
  await expect(page.getByRole('banner')).toHaveCount(0);
  await expect(page.getByText(toastTitle)).toHaveCount(0);
  const link = page.getByRole('link', { name: 'Ir al inicio de sesión' });
  await page.unroute('**/login');
  if (await link.isVisible()) {
    await expect(link).toHaveAttribute('href', '/login');
    await link.click().catch(async (error: unknown) => {
      if (!(await login.isVisible())) throw error;
    });
  }
  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole('button', { name: 'Iniciar sesión', exact: true }),
  ).toBeVisible();
  expect(actions).toBe(1);
});

for (const delivery of ['normal', 'no document', 'body lost'] as const) {
  test(`unconfirmed logout preserves the informational notice: ${delivery}`, async ({
    page,
    baseURL,
    browser,
  }) => {
    const fixture = process.env.SEC02_FAULT_FILE;
    test.skip(!fixture, 'Requires the local Auth fault proxy.');
    if (!fixture || !baseURL || new URL(baseURL).hostname !== '127.0.0.1') {
      throw new Error('Expected a local application and fault fixture.');
    }
    const { email, password } = await registerUser(page, 'sec01b-notice');
    const sibling =
      delivery === 'normal' ? await browser.newContext({ baseURL }) : null;
    if (sibling) {
      const other = await sibling.newPage();
      await other.goto('/login');
      await other.getByLabel('Correo electrónico', { exact: true }).fill(email);
      await other.getByLabel('Contraseña', { exact: true }).fill(password);
      await other
        .getByRole('button', { name: 'Iniciar sesión', exact: true })
        .click();
      await expect(other).toHaveURL(/\/dashboard$/);
    }
    const cookie = async () =>
      (await page.context().cookies()).find(
        ({ name }) => name === noticeCookie,
      );
    let actions = 0;
    page.on('request', (request) => {
      if (request.headers()['next-action']) actions++;
    });
    if (delivery === 'no document') {
      await page.route('**/login?logout=unconfirmed', (route) =>
        route.fulfill({ status: 204 }),
      );
    }
    if (delivery === 'body lost') {
      await page.route('**/dashboard', async (route) => {
        if (!route.request().headers()['next-action']) return route.fallback();
        const response = await route.fetch({ maxRedirects: 0 });
        await route.fulfill({ response, body: '' });
      });
    }
    writeFileSync(fixture, 'logout-unavailable');
    try {
      await page.getByRole('button', { name: /Menú de cuenta/ }).click();
      await page.getByRole('menuitem', { name: 'Cerrar sesión' }).click();
      await expect.poll(async () => (await cookie())?.value).toBe('1');
      expect(await cookie()).toMatchObject({
        httpOnly: true,
        sameSite: 'Lax',
        path: '/',
      });
      expect((await cookie())?.expires).toBeGreaterThan(
        Date.now() / 1000 + 270,
      );
      expect((await cookie())?.expires).toBeLessThanOrEqual(
        Date.now() / 1000 + 301,
      );
      if (delivery === 'normal')
        await expect(page).toHaveURL(/\/login\?logout=unconfirmed$/);
      if (delivery === 'no document') await expect(page).toHaveURL(/\/login$/);
      if (delivery === 'body lost') await page.goto('/login');
      await expect(
        page.getByRole('alert').filter({ hasText: warning }),
      ).toHaveCount(1);
      await expect(
        page.getByRole('heading', { name: 'Tu semana' }),
      ).toHaveCount(0);
      expect(actions).toBe(1);
      if (sibling) {
        const response = await sibling.request.get('/dashboard', {
          maxRedirects: 0,
        });
        expect(response.status()).toBe(200);
        expect(await response.text()).toContain('Tu semana');
        expect(
          (await sibling.cookies()).some(({ name }) => name === noticeCookie),
        ).toBe(false);
      }
    } finally {
      writeFileSync(fixture, 'healthy');
      await sibling?.close();
    }

    await page.goto('/login');
    await page.getByLabel('Correo electrónico', { exact: true }).fill(email);
    await page.getByLabel('Contraseña', { exact: true }).fill(password);
    await page
      .getByRole('button', { name: 'Iniciar sesión', exact: true })
      .click();
    await expect(page).toHaveURL(/\/dashboard$/);
    expect(await cookie()).toBeUndefined();
  });
}

for (const remoteConfirmed of [false, true]) {
  test(`losing the entire action response hides private content (remote confirmed: ${remoteConfirmed})`, async ({
    page,
    request,
    baseURL,
  }) => {
    const fixture = process.env.SEC02_FAULT_FILE;
    test.skip(!fixture, 'Requires the local Auth fault proxy.');
    if (!fixture || !baseURL || new URL(baseURL).hostname !== '127.0.0.1') {
      throw new Error('Expected a local application and fault fixture.');
    }
    await registerUser(page, 'sec01b-notice-headers');
    let noticeSent = false;
    await page.route('**/dashboard', async (route) => {
      const original = route.request();
      if (!original.headers()['next-action']) return route.fallback();
      // The test API client receives the real response; the browser receives neither headers nor body.
      const response = await request.post(original.url(), {
        headers: await original.allHeaders(),
        data: original.postDataBuffer() ?? undefined,
        maxRedirects: 0,
      });
      noticeSent = response
        .headersArray()
        .some(
          ({ name, value }) =>
            name.toLowerCase() === 'set-cookie' &&
            value.startsWith(`${noticeCookie}=1;`),
        );
      await route.abort();
    });
    writeFileSync(fixture, remoteConfirmed ? 'healthy' : 'logout-unavailable');
    try {
      await page.getByRole('button', { name: /Menú de cuenta/ }).click();
      await page.getByRole('menuitem', { name: 'Cerrar sesión' }).click();
      await expect(page.getByText(toastTitle)).toBeVisible();
      expect(noticeSent).toBe(!remoteConfirmed);
      await expect(
        page.getByRole('button', { name: /Menú de cuenta/ }),
      ).toHaveCount(0);
      if (remoteConfirmed) {
        await page.getByRole('link', { name: 'Verificar sesión' }).click();
        await expect(page).toHaveURL(/\/login$/);
      }
      expect(
        (await page.context().cookies()).some(
          ({ name }) => name === noticeCookie,
        ),
      ).toBe(false);
    } finally {
      writeFileSync(fixture, 'healthy');
    }
  });
}

test('settings and the account menu share one attempt and require verification after a failure', async ({
  page,
}) => {
  await registerUser(page, 'sec01b-coordination');
  await page.goto('/settings');
  let release!: () => void;
  const paused = new Promise<void>((resolve) => {
    release = resolve;
  });
  let requests = 0;
  await page.route('**/settings', async (route) => {
    if (!route.request().headers()['next-action'] || ++requests !== 1) {
      return route.continue();
    }
    await paused;
    await route.abort();
  });

  const closeFromSettings = async () => {
    await page
      .getByRole('button', { name: 'Cerrar sesión', exact: true })
      .click();
  };
  try {
    await closeFromSettings();
    await expect(
      page.getByRole('button', { name: 'Cerrando sesión…', exact: true }),
    ).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const account = page.getByRole('button', {
      name: 'Cerrando sesión',
      exact: true,
    });
    await expect(account).toBeDisabled();
    await account.dispatchEvent('click');
    await expect(
      page.getByRole('menuitem', { name: 'Cerrar sesión' }),
    ).toHaveCount(0);
    expect(requests).toBe(1);
  } finally {
    release();
  }

  await expect(page.getByText(toastTitle)).toHaveCount(1);
  await expect(
    page.getByRole('button', { name: /Menú de cuenta/ }),
  ).toHaveCount(0);
  expect(requests).toBe(1);
  await page.getByRole('link', { name: 'Verificar sesión' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto('/settings');
  await closeFromSettings();
  await expect(page).toHaveURL(/\/login$/);
  expect(requests).toBe(2);
});
