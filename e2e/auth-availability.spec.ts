import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';

const workdir = process.env.SEC02_STACK;
const faultFile = process.env.SEC02_FAULT_FILE;
const message = 'No pudimos verificar tu sesión';

test.skip(
  !workdir || !faultFile,
  'Requires the disposable SEC-02 stack and auth-fault proxy.',
);
test.describe.configure({ mode: 'serial' });

function fault(mode: string) {
  if (!faultFile) throw new Error('Missing local fault file');
  writeFileSync(faultFile, mode);
}

function getFixtureApi() {
  if (!workdir) throw new Error('Missing disposable stack');
  const { API_URL, SERVICE_ROLE_KEY, ANON_KEY } = JSON.parse(
    execFileSync(
      'npx',
      ['supabase', '--workdir', workdir, 'status', '-o', 'json'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    ),
  );
  if (new URL(API_URL).hostname !== '127.0.0.1')
    throw new Error('Expected local Supabase');
  return {
    async post(path: string, body: unknown, token = ANON_KEY) {
      const response = await fetch(`${API_URL}${path}`, {
        method: 'POST',
        headers: {
          apikey: token === SERVICE_ROLE_KEY ? SERVICE_ROLE_KEY : ANON_KEY,
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      if (!response.ok)
        throw new Error(`Local fixture request failed: ${response.status}`);
      return response.status === 204 ? null : response.json();
    },
    adminKey: SERVICE_ROLE_KEY,
  };
}

async function signedInUser(page: Page) {
  const api = getFixtureApi();
  const credentials = {
    email: `sec02-${randomUUID()}@example.test`,
    password: `Sec02!${randomUUID()}`,
  };
  await api.post(
    '/auth/v1/admin/users',
    {
      ...credentials,
      user_metadata: {
        legal: {
          adult: true,
          accepted: true,
          authorized: true,
          terms: '1',
          privacy: '1',
        },
      },
      email_confirm: true,
    },
    api.adminKey,
  );
  await page.goto('/login');
  await page
    .getByLabel('Correo electrónico', { exact: true })
    .fill(credentials.email);
  await page
    .getByLabel('Contraseña', { exact: true })
    .fill(credentials.password);
  await page
    .getByRole('button', { name: 'Iniciar sesión', exact: true })
    .click();
  await expect(page.getByRole('heading', { name: 'Tu semana' })).toBeVisible();
  const cookies = (await page.context().cookies())
    .filter(({ name }) => /^sb-.*-auth-token(?:\.\d+)?$/.test(name))
    .sort((a, b) => a.name.localeCompare(b.name));
  const session = JSON.parse(
    Buffer.from(
      cookies
        .map(({ value }) => value)
        .join('')
        .replace(/^base64-/, ''),
      'base64url',
    ).toString(),
  );
  const { today } = await api.post(
    '/rest/v1/rpc/get_finance_snapshot',
    {},
    session.access_token,
  );
  const marker = `SEC02 ${randomUUID()}`;
  await api.post(
    '/rest/v1/rpc/create_income',
    {
      p_title: marker,
      p_amount: 100,
      p_scheduled_date: today,
      p_description: null,
      p_category_id: null,
    },
    session.access_token,
  );
  const monday = new Date(`${today}T12:00:00Z`);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return {
    api,
    cookies,
    session,
    marker,
    credentials,
    today,
    agenda: `/api/agenda?week=${monday.toISOString().slice(0, 10)}`,
  };
}

async function replaceSessionCookie(
  page: Page,
  original: Awaited<ReturnType<ReturnType<Page['context']>['cookies']>>[number],
  session: unknown,
) {
  await page.context().clearCookies();
  await page.context().addCookies([
    {
      ...original,
      name: original.name.replace(/\.\d+$/, ''),
      value: `base64-${Buffer.from(JSON.stringify(session)).toString('base64url')}`,
    },
  ]);
}

test.beforeEach(() => fault('healthy'));
test.afterEach(() => fault('healthy'));

test('a weekly 401 with a valid Auth session does not trigger an automatic redirect loop', async ({
  page,
}) => {
  await signedInUser(page);
  fault('agenda-without-jwt');
  const requestedWeeks: number[] = [];
  page.on('response', (response) => {
    if (new URL(response.url()).pathname === '/api/agenda') {
      requestedWeeks.push(response.status());
    }
  });
  const nextWeek = page
    .getByRole('region', { name: 'Agenda semanal' })
    .getByRole('button', { name: 'Semana siguiente' });
  const rejection = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/agenda' &&
      response.status() === 401,
  );
  for (let index = 0; index < 3; index++) await nextWeek.click();
  const denied = await rejection;
  expect(await denied.json()).toMatchObject({
    code: 'DATA_AUTHORIZATION_REJECTED',
  });
  const agenda = page.getByRole('region', { name: 'Agenda semanal' });
  await expect(agenda.getByRole('alert')).toContainText('No pudimos autorizar');
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'Tu semana' })).toBeVisible();
  expect(requestedWeeks).toEqual([401]);
  await agenda.getByRole('button', { name: 'Reintentar' }).click();
  await expect(agenda.getByRole('alert')).toContainText('No pudimos autorizar');
  expect(requestedWeeks).toEqual([401, 401]);
  fault('healthy');
  const recovered = page.waitForResponse(
    (response) => response.url() === denied.url() && response.status() === 200,
  );
  await agenda.getByRole('button', { name: 'Reintentar' }).click();
  await recovered;
  await expect(nextWeek).toBeVisible();
  await agenda.getByRole('button', { name: 'Hoy', exact: true }).click();
  await expect.poll(() => requestedWeeks).toEqual([401, 401, 200, 200]);
});

test('after revocation, a failed login navigation withdraws every private section', async ({
  page,
}) => {
  const { api, session, marker, credentials, today } = await signedInUser(page);
  const tomorrow = new Date(`${today}T12:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const upcoming = `${marker} próximo`;
  await api.post(
    '/rest/v1/rpc/create_income',
    {
      p_title: upcoming,
      p_amount: 250,
      p_scheduled_date: tomorrow.toISOString().slice(0, 10),
      p_description: null,
      p_category_id: null,
    },
    session.access_token,
  );
  await page.reload();
  await expect(page.getByText(upcoming, { exact: true })).toBeVisible();
  let logoutRequests = 0;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/auth/v1/logout') logoutRequests++;
  });
  await api.post('/auth/v1/logout?scope=local', {}, session.access_token);
  await page.route('**/login', (route) => route.fulfill({ status: 204 }));
  const section = page.getByRole('region', { name: 'Agenda semanal' });
  const next = section.getByRole('button', { name: 'Semana siguiente' });
  await next.click();
  await next.click();
  const denied = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/agenda' &&
      response.status() === 401,
  );
  await next.click();
  expect(await (await denied).json()).toMatchObject({
    code: 'SESSION_INVALID',
  });
  const recovery = page.getByRole('heading', {
    name: 'Tu sesión ya no es válida',
  });
  const login = page.getByRole('link', { name: 'Ir al inicio de sesión' });
  await expect(recovery).toBeVisible();
  await expect(login).toHaveAttribute('href', '/login');
  await expect(page.getByRole('banner')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Tu semana' })).toHaveCount(0);
  await expect(section).toHaveCount(0);
  await expect(
    page.getByRole('region', { name: 'Tus obligaciones' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('region', { name: 'Próximos 7 días' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('region', { name: 'Próximas 4 semanas' }),
  ).toHaveCount(0);
  await expect(page.getByText(upcoming, { exact: true })).toHaveCount(0);
  await expect(page.getByText(marker)).toHaveCount(0);
  await expect(
    page.getByText('No pudimos confirmar el cierre de sesión.'),
  ).toHaveCount(0);
  expect(logoutRequests).toBe(0);
  await page.unroute('**/login');
  await login.click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole('button', { name: 'Iniciar sesión', exact: true }),
  ).toBeEnabled();
  const email = page.getByLabel('Correo electrónico', { exact: true });
  const password = page.getByLabel('Contraseña', { exact: true });
  await email.fill(credentials.email);
  await expect(email).toHaveValue(credentials.email);
  await password.fill(credentials.password);
  await expect(password).toHaveValue(credentials.password);
  await page
    .getByRole('button', { name: 'Iniciar sesión', exact: true })
    .click();
  await expect(page.getByRole('heading', { name: 'Tu semana' })).toBeVisible();
  await expect(page.getByRole('banner')).toBeVisible();
});

test('invalidating an open modal unmounts it with the rest of the private UI', async ({
  page,
}) => {
  const { api, session, marker, today } = await signedInUser(page);

  for (const index of [1, 2, 3]) {
    await api.post(
      '/rest/v1/rpc/create_income',
      {
        p_title: `${marker} modal ${index}`,
        p_amount: 100 + index,
        p_scheduled_date: today,
        p_description: null,
        p_category_id: null,
      },
      session.access_token,
    );
  }

  await page.reload();
  const section = page.getByRole('region', { name: 'Agenda semanal' });
  const openAll = section.getByRole('button', {
    name: 'Ver los 4 movimientos',
  });
  await expect(openAll).toBeVisible();
  await openAll.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  await api.post('/auth/v1/logout?scope=local', {}, session.access_token);
  await page.route('**/login', (route) => route.fulfill({ status: 204 }));
  const denied = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/agenda' &&
      response.status() === 401,
  );
  const calendar = section.getByRole('application');
  const next = page.getByRole('button', { name: 'Semana siguiente' });
  let label = await calendar.getAttribute('aria-label');

  // The first two weeks are part of the initial snapshot; the third one is fetched.
  for (let step = 0; step < 3; step++) {
    await next.evaluate((button) => {
      button.dispatchEvent(
        new MouseEvent('click', { bubbles: true, cancelable: true }),
      );
    });
    await expect
      .poll(() => calendar.getAttribute('aria-label'))
      .not.toBe(label);
    label = await calendar.getAttribute('aria-label');
  }

  expect(await (await denied).json()).toMatchObject({
    code: 'SESSION_INVALID',
  });
  await expect(
    page.getByRole('heading', { name: 'Tu sesión ya no es válida' }),
  ).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await expect(section).toHaveCount(0);
  await expect(page.getByRole('banner')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Tu semana' })).toHaveCount(0);
  await expect(page.getByText(marker)).toHaveCount(0);
});

test('private HTML, RSC, prefetch, Server Actions and the agenda fail closed and recover', async ({
  page,
  browser,
  baseURL,
}) => {
  if (!baseURL || new URL(baseURL).hostname !== '127.0.0.1')
    throw new Error('Expected local Next.js');
  const a = await signedInUser(page);
  const b = await browser.newContext({ baseURL });
  try {
    const secondPage = await b.newPage();
    const other = await signedInUser(secondPage);
    const responses = await Promise.all([
      page.request.get(a.agenda),
      secondPage.request.get(other.agenda),
    ]);
    for (const [index, response] of responses.entries()) {
      const text = await response.text();
      expect(response.status()).toBe(200);
      expect(text).toContain(index ? other.marker : a.marker);
      expect(text).not.toContain(index ? a.marker : other.marker);
    }

    for (const mode of ['unavailable', 'rate', 'timeout', 'network']) {
      fault(mode);
      const variants: Record<string, string>[] = [
        {},
        { RSC: '1' },
        { RSC: '1', 'Next-Router-Prefetch': '1' },
      ];
      for (const headers of variants) {
        const response = await page.request.get('/dashboard', {
          headers,
          maxRedirects: 0,
        });
        expect(response.status()).toBe(503);
        expect(response.headers()['cache-control']).toBe('private, no-store');
        expect(response.headers().location).toBeUndefined();
        expect(response.headers()['set-cookie']).toBeUndefined();
        expect(await response.text()).toContain(message);
      }
      const agenda = await page.request.get(a.agenda, { maxRedirects: 0 });
      expect(agenda.status()).toBe(503);
      expect(agenda.headers()['cache-control']).toBe('private, no-store');
      expect(await agenda.json()).toEqual({
        error: expect.stringContaining(message),
      });
    }

    const action = await page.request.post('/dashboard', {
      headers: { 'Next-Action': 'fixture-action' },
      data: '[]',
      maxRedirects: 0,
    });
    expect(action.status()).toBe(503);
    expect(await action.text()).toContain(message);
    expect(
      (await page.request.get('/login', { maxRedirects: 0 })).status(),
    ).toBe(200);
    const admin = await page.request.get('/api/cron/daily', {
      maxRedirects: 0,
    });
    expect(await admin.text()).not.toContain(message);
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: message })).toBeVisible();
    fault('healthy');
    await page.getByRole('link', { name: 'Reintentar' }).click();
    await expect(
      page.getByRole('heading', { name: 'Tu semana' }),
    ).toBeVisible();
    expect((await page.request.get(a.agenda)).status()).toBe(200);

    // The proxy must reject a real action before it reaches the logout handler.
    fault('unavailable');
    const actionResponse = page.waitForResponse((response) =>
      Boolean(response.request().headers()['next-action']),
    );
    await page.getByRole('button', { name: /Menú de cuenta/ }).click();
    await page.getByRole('menuitem', { name: 'Cerrar sesión' }).click();
    expect((await actionResponse).status()).toBe(503);
    await expect(
      page.getByText('No pudimos confirmar el cierre de sesión.'),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(
      page.getByRole('link', { name: 'Obligaciones', exact: true }),
    ).toHaveCount(0);

    await page.goto('/obligations');
    await expect(page.getByRole('heading', { name: message })).toBeVisible();
    await expect(page).toHaveURL(/\/obligations$/);
    fault('healthy');
    await page.getByRole('link', { name: 'Reintentar' }).click();
    await expect(
      page.getByRole('heading', { name: 'Obligaciones' }),
    ).toBeVisible();
    expect((await page.request.get(a.agenda)).status()).toBe(200);
  } finally {
    await b.close();
  }
});

test('only definitively invalid sessions redirect; the SDK can clear revoked cookies', async ({
  page,
}) => {
  const { api, session, cookies, agenda } = await signedInUser(page);
  await api.post('/auth/v1/logout?scope=local', {}, session.access_token);
  const response = await page.request.get(agenda, { maxRedirects: 0 });
  expect(response.status()).toBe(401);
  expect(await response.json()).toMatchObject({ code: 'SESSION_INVALID' });
  expect(response.headers()['cache-control']).toBe('private, no-store');
  expect(response.headers()['set-cookie']).toContain('Max-Age=0');
  expect(
    (await page.context().cookies()).some(({ name }) =>
      cookies.some((cookie) => cookie.name === name),
    ),
  ).toBe(false);
  const absent = await page.request.get('/dashboard', { maxRedirects: 0 });
  expect(absent.status()).toBe(307);
});

for (const [failure, expected] of [
  ['bad JWT', 307],
  ['revoked refresh token', 307],
  ['ambiguous refresh validation failure', 503],
] as const) {
  test(`the proxy returns ${expected} for ${failure}`, async ({ page }) => {
    const { api, session, cookies } = await signedInUser(page);
    if (failure === 'bad JWT') {
      session.access_token = 'invalid-jwt';
    } else {
      session.expires_at = 1;
      if (failure === 'revoked refresh token') {
        await api.post('/auth/v1/logout?scope=local', {}, session.access_token);
      } else {
        session.refresh_token = 'invalid-refresh-token';
      }
    }
    const original = cookies[0];
    if (!original) throw new Error('Expected a Supabase session cookie');
    await replaceSessionCookie(page, original, session);
    const response = await page.request.get('/dashboard', { maxRedirects: 0 });
    expect(response.status()).toBe(expected);
    if (expected === 307)
      expect(response.headers().location).toContain('/login');
    else expect(response.headers().location).toBeUndefined();
  });
}

test('the 503 preserves SDK cookie rotation when refresh succeeds before verification fails', async ({
  page,
}) => {
  const { session, cookies, agenda } = await signedInUser(page);
  const original = cookies[0];
  if (!original) throw new Error('Expected a Supabase session cookie');
  await replaceSessionCookie(page, original, { ...session, expires_at: 1 });
  fault('unavailable');
  const unavailable = await page.request.get(agenda, { maxRedirects: 0 });
  expect(unavailable.status()).toBe(503);
  expect(unavailable.headers()['set-cookie']).toContain(original.name);
  expect(unavailable.headers()['cache-control']).toBe('private, no-store');
  fault('healthy');
  expect((await page.request.get(agenda)).status()).toBe(200);
});
