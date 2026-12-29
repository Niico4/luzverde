import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { expect, type Page, test } from '@playwright/test';

import { registerUser, signOut } from './helpers';

const workdir = process.env.SEC02_STACK;

test.skip(
  !workdir,
  'Requires the disposable SEC-02 stack with authenticated fixtures.',
);

function fixtureApi() {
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

async function addIncome(email: string, password: string, title: string) {
  const api = fixtureApi();
  const login = await api.post('/auth/v1/token?grant_type=password', {
    email,
    password,
  });
  const snapshot = await api.post(
    '/rest/v1/rpc/get_finance_snapshot',
    {},
    login.access_token,
  );
  await api.post(
    '/rest/v1/rpc/create_income',
    {
      p_title: title,
      p_amount: 42,
      p_scheduled_date: snapshot.today,
      p_description: null,
      p_category_id: null,
    },
    login.access_token,
  );
  return snapshot.today as string;
}

function mondayOf(date: string) {
  const monday = new Date(`${date}T12:00:00Z`);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return monday.toISOString().slice(0, 10);
}

async function expectNoMarker(page: Page, marker: string) {
  await expect(page.getByText(marker, { exact: true })).toHaveCount(0);
}

test('switching accounts in the same browser never reuses the previous financial data', async ({
  page,
}) => {
  const first = await registerUser(page, 'isolation-a');
  const firstMarker = `SEC-QA A ${randomUUID()}`;
  const today = await addIncome(first.email, first.password, firstMarker);

  await page.goto('/dashboard');
  await expect(
    page
      .getByText(firstMarker, { exact: true })
      .filter({ visible: true })
      .first(),
  ).toBeVisible();

  const document = await page.request.get('/dashboard', { maxRedirects: 0 });
  expect(document.status()).toBe(200);
  expect(document.headers()['cache-control']).toMatch(
    /(?:^|, )no-store(?:,|$)/,
  );
  expect(document.headers()['set-cookie']).toBeUndefined();

  const agenda = await page.request.get(`/api/agenda?week=${mondayOf(today)}`, {
    maxRedirects: 0,
  });
  expect(agenda.status()).toBe(200);
  expect(agenda.headers()['cache-control']).toBe('private, no-store');

  await signOut(page);

  const second = await registerUser(page, 'isolation-b');
  const secondMarker = `SEC-QA B ${randomUUID()}`;
  await addIncome(second.email, second.password, secondMarker);

  await page.goto('/dashboard');
  const visibleSecondMarker = page
    .getByText(secondMarker, { exact: true })
    .filter({ visible: true })
    .first();
  await expect(visibleSecondMarker).toBeVisible();
  await expectNoMarker(page, firstMarker);

  for (const [link, heading] of [
    ['Obligaciones', 'Obligaciones'],
    ['Ingresos', 'Ingresos'],
    ['Inicio', 'Tu semana'],
  ] as const) {
    await page.getByRole('link', { name: link, exact: true }).click();
    await expect(
      page.getByRole('heading', { name: heading, exact: true }),
    ).toBeVisible();
    await expectNoMarker(page, firstMarker);
  }

  for (let step = 0; step < 4; step++) {
    await page.goBack();
    await expectNoMarker(page, firstMarker);
  }
  for (let step = 0; step < 4; step++) {
    await page.goForward();
    await expectNoMarker(page, firstMarker);
  }

  await expect(page.getByRole('heading', { name: 'Tu semana' })).toBeVisible();
  await expectNoMarker(page, firstMarker);
  await expect(visibleSecondMarker).toBeVisible();
});
