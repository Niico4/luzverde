import { execFileSync } from 'node:child_process';
import { expect, type Page, type Route, test } from '@playwright/test';

import { registerUser } from './helpers';

const agendaUrl = '**/api/agenda?week=*';
const agenda = (page: Page) =>
  page.getByRole('region', { name: 'Agenda semanal' });
const nextWeek = (page: Page) =>
  agenda(page).getByRole('button', { name: 'Semana siguiente' });
const previousWeek = (page: Page) =>
  agenda(page).getByRole('button', { name: 'Semana anterior' });

async function fulfillWeek(
  route: Route,
  maintenanceStatus: 'succeeded' | 'unconfirmed',
) {
  const monday = new URL(route.request().url()).searchParams.get('week');
  if (!monday) throw new Error('Falta el lunes solicitado');

  // Populate every day so the test does not depend on the business weekday.
  const byDate = Object.fromEntries(
    Array.from({ length: 7 }, (_, offset) => {
      const date = new Date(`${monday}T00:00:00Z`);
      date.setUTCDate(date.getUTCDate() + offset);
      const day = date.toISOString().slice(0, 10);
      return [
        day,
        Array.from({ length: 5 }, (_, index) => ({
          id: `${day}-${index}`,
          date: day,
          amount: '81.25',
          overdue: false,
          title: `Semana ${monday} · Movimiento ${index + 1}`,
          type: 'Pago',
          description: 'Pago de prueba',
          href: '/obligations',
        })),
      ];
    }),
  );
  await route.fulfill({
    json: { maintenanceStatus, week: { monday, byDate } },
  });
  return monday;
}

test('las rutas que consumen los contratos compartidos renderizan', async ({
  page,
}) => {
  await registerUser(page, 'maintenance-contracts');

  const failures: string[] = [];
  for (const [path, heading] of [
    ['/incomes', 'Ingresos'],
    ['/obligations', 'Obligaciones'],
    ['/notifications', 'Notificaciones'],
  ] as const) {
    await page.goto(path);
    const result = page
      .getByRole('heading', { name: heading, exact: true })
      .or(
        page.getByRole('heading', { name: 'No pudimos cargar esta pantalla' }),
      );
    await expect(result).toBeVisible();
    if (
      !(await page
        .getByRole('heading', { name: heading, exact: true })
        .isVisible())
    ) {
      failures.push(path);
    }
  }
  expect(failures).toEqual([]);
});

test('la agenda recupera una semana provisional y diferencia 500 de sesión ausente', async ({
  page,
}) => {
  await registerUser(page, 'maintenance-retry');
  let requests = 0;
  await page.route(agendaUrl, async (route) => {
    requests++;
    if (requests === 1) return route.fulfill({ status: 500 });
    if (requests === 4)
      return route.fulfill({ status: 401, json: { code: 'SESSION_INVALID' } });
    await fulfillWeek(route, requests === 2 ? 'unconfirmed' : 'succeeded');
  });

  for (let offset = 0; offset < 3; offset++) await nextWeek(page).click();
  await expect(
    agenda(page).getByText(/No pudimos consultar los movimientos/),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard$/);
  await agenda(page)
    .getByRole('button', { name: 'Reintentar', exact: true })
    .click();
  await expect(
    agenda(page).getByText('5 movimientos disponibles', { exact: true }),
  ).toBeVisible();
  await agenda(page)
    .getByRole('button', { name: 'Ver movimientos disponibles' })
    .click();
  await expect(
    page.getByRole('dialog').getByText(/Movimiento 5/),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await agenda(page)
    .getByRole('button', { name: 'Reintentar actualización' })
    .click();
  await expect(
    agenda(page).getByText('5 movimientos', { exact: true }),
  ).toBeVisible();
  expect(requests).toBe(3);

  await page.context().clearCookies();
  await nextWeek(page).click();
  await expect(page).toHaveURL(/\/login(?:\?|$)/);
  await expect(agenda(page)).toHaveCount(0);
});

test('la novena semana remota expulsa la primera del caché', async ({
  page,
}) => {
  await registerUser(page, 'maintenance-cache');
  const requests: string[] = [];
  await page.route(agendaUrl, async (route) => {
    requests.push(await fulfillWeek(route, 'succeeded'));
  });

  await nextWeek(page).click();
  await nextWeek(page).click();
  for (let index = 0; index < 9; index++) {
    await nextWeek(page).click();
    await expect.poll(() => requests.length).toBe(index + 1);
    await expect(
      agenda(page).getByText(`Semana ${requests[index]} · Movimiento 1`),
    ).toBeVisible();
  }

  for (let index = 7; index >= 0; index--) {
    await previousWeek(page).click();
    await expect(
      agenda(page).getByText(`Semana ${requests[index]} · Movimiento 1`),
    ).toBeVisible();
  }
  expect(requests).toHaveLength(10);
  expect(requests[9]).toBe(requests[0]);
});

test('la agenda detecta el 401 JSON real del proxy al perder la sesión', async ({
  page,
}) => {
  await registerUser(page, 'maintenance-session');
  await nextWeek(page).click();
  await nextWeek(page).click();
  await page.context().clearCookies();

  const apiResponse = page.waitForResponse(
    (response) =>
      response.url().includes('/api/agenda?week=') && response.status() === 401,
  );
  await nextWeek(page).click();
  const response = await apiResponse;
  expect(response.headers()['content-type']).toContain('application/json');
  expect(response.headers()['cache-control']).toBe('private, no-store');
  await expect(page).toHaveURL(/\/login$/);
  await expect(agenda(page)).toHaveCount(0);
});

test('la agenda bloquea un 401 sin código conocido y solo reintenta bajo petición', async ({
  page,
}) => {
  await registerUser(page, 'maintenance-unknown');
  const replies = ['', '{}', '{"code":"UNKNOWN"}'];
  const requested: string[] = [];
  await page.route('**/api/agenda?week=*', async (route) => {
    const url = route.request().url();
    requested.push(url);
    await route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: replies[requested.length - 1] ?? '',
    });
  });
  for (let index = 0; index < 3; index++) await nextWeek(page).click();
  for (let index = 0; index < replies.length; index++) {
    await expect(agenda(page).getByRole('alert')).toContainText(
      'No pudimos autorizar',
    );
    await expect(nextWeek(page)).toHaveCount(0);
    await expect(agenda(page).getByRole('grid')).toHaveCount(0);
    await expect(
      agenda(page).getByRole('link', { name: 'Ir al inicio de sesión' }),
    ).toHaveCount(0);
    expect(requested).toHaveLength(index + 1);
    if (index + 1 < replies.length) {
      await agenda(page).getByRole('button', { name: 'Reintentar' }).click();
    }
  }
  expect(new Set(requested).size).toBe(1);
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('un 401 obsoleto no bloquea la agenda si se abortó mientras se leía su cuerpo', async ({
  page,
}) => {
  await registerUser(page, 'maintenance-body-abort');
  await page.evaluate(() => {
    const json = Response.prototype.json;
    Response.prototype.json = async function () {
      if (this.status === 401 && this.url.includes('/api/agenda')) {
        document.documentElement.dataset.readingRejectedWeek = 'true';
        await new Promise<void>((resolve) =>
          window.addEventListener('release-rejected-week', () => resolve(), {
            once: true,
          }),
        );
        document.documentElement.dataset.releasedRejectedWeek = 'true';
      }
      return json.call(this);
    };
  });
  let calls = 0;
  await page.route('**/api/agenda?week=*', async (route) => {
    if (++calls === 1) {
      await route.fulfill({ status: 401, json: { code: 'SESSION_INVALID' } });
      return;
    }
    const monday = new URL(route.request().url()).searchParams.get('week');
    await route.fulfill({
      json: { week: { monday, byDate: {} }, maintenanceStatus: 'succeeded' },
    });
  });
  for (let index = 0; index < 3; index++) await nextWeek(page).click();
  await expect(page.locator('html')).toHaveAttribute(
    'data-reading-rejected-week',
    'true',
  );
  await nextWeek(page).click();
  await expect.poll(() => calls).toBe(2);
  await page.evaluate(() =>
    window.dispatchEvent(new Event('release-rejected-week')),
  );
  await expect(page.locator('html')).toHaveAttribute(
    'data-released-rejected-week',
    'true',
  );
  await expect(nextWeek(page)).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('una respuesta tardía no reemplaza los movimientos de la semana seleccionada', async ({
  page,
}) => {
  await registerUser(page, 'maintenance-race');
  let releaseFirst!: () => void;
  const firstMayFinish = new Promise<void>((resolve) => {
    releaseFirst = resolve;
  });
  let requests = 0;
  let secondMonday: string | undefined;
  let firstFinished = false;
  await page.route(agendaUrl, async (route) => {
    if (++requests === 1) {
      await firstMayFinish;
      try {
        await fulfillWeek(route, 'unconfirmed');
      } catch {
        // The browser may already have canceled the intercepted request.
      } finally {
        firstFinished = true;
      }
    } else {
      secondMonday = await fulfillWeek(route, 'succeeded');
    }
  });

  try {
    for (let offset = 0; offset < 3; offset++) await nextWeek(page).click();
    await expect.poll(() => requests).toBe(1);
    await nextWeek(page).click();
    await expect.poll(() => secondMonday).toBeTruthy();
    const movement = agenda(page).getByText(
      `Semana ${secondMonday} · Movimiento 1`,
    );
    await expect(movement).toBeVisible();
    releaseFirst();
    await expect.poll(() => firstFinished).toBe(true);
    await expect(movement).toBeVisible();
    await expect(
      agenda(page).getByText('5 movimientos', { exact: true }),
    ).toBeVisible();
    expect(requests).toBe(2);
  } finally {
    releaseFirst();
  }
});

test('recuperar una semana no confirma el tablero; el refresco global invalida el modal abierto', async ({
  page,
  baseURL,
}) => {
  test.skip(
    process.env.RES01_LOCAL_FAULT !== '1' ||
      !baseURL ||
      new URL(baseURL).hostname !== '127.0.0.1',
    'Requiere Supabase Docker local y autorización explícita para el fixture SQL.',
  );

  const { email } = await registerUser(page, 'maintenance-global');
  if (!/^maintenance-global-[a-z0-9-]+@example\.com$/.test(email)) {
    throw new Error(
      'El fallo solo puede aplicarse al usuario sintético de esta prueba',
    );
  }
  const sql = (input: string) =>
    execFileSync(
      'docker',
      [
        'exec',
        '-i',
        process.env.RES01_LOCAL_DB_CONTAINER ?? 'supabase_db_luzverde',
        'psql',
        '-XqAt',
        '-v',
        'ON_ERROR_STOP=1',
        '-U',
        'supabase_admin',
        '-d',
        'postgres',
      ],
      { input, encoding: 'utf8' },
    );
  const id = sql(`select id from auth.users where email = '${email}';`).trim();
  if (!/^[a-f0-9-]{36}$/.test(id))
    throw new Error('No se encontró el usuario local de prueba');
  const fixture = `res01_${id.replaceAll('-', '')}`;
  sql(`
    begin;
    select set_config('request.jwt.claims', json_build_object(
      'role','authenticated','sub',user_id,'session_id',id
    )::text, true) from auth.sessions where user_id='${id}';
    select public.create_income('Serie RES-01', null, null, 10,
      public.current_business_date(), true, 'WEEKLY');
    create function public.${fixture}() returns trigger language plpgsql
    as $$ begin raise exception 'RES-01: fallo controlado'; end; $$;
    create trigger ${fixture} before update on public.incomes
      for each row when (old.user_id = '${id}') execute function public.${fixture}();
    commit;
  `);
  const removeFault = () =>
    sql(`
    begin;
    drop trigger if exists ${fixture} on public.incomes;
    drop function if exists public.${fixture}();
    commit;
  `);

  let releaseRefresh!: () => void;
  const refreshMayFinish = new Promise<void>((resolve) => {
    releaseRefresh = resolve;
  });
  try {
    await page.reload();
    const warning = page.getByText('No pudimos confirmar la actualización', {
      exact: true,
    });
    await expect(warning).toBeVisible();
    await expect(page.getByText('Serie RES-01').first()).toBeVisible();
    removeFault();
    await page.route(agendaUrl, async (route) => {
      const response = await route.fetch();
      expect(response.status()).toBe(200);
      expect(response.headers()['cache-control']).toBe('private, no-store');
      expect((await response.json()).maintenanceStatus).toBe('succeeded');
      // Supply enough rows to exercise the modal without changing the RPC result.
      await fulfillWeek(route, 'succeeded');
    });
    await agenda(page)
      .getByRole('button', { name: 'Reintentar actualización' })
      .click();
    await expect(
      agenda(page).getByText('5 movimientos', { exact: true }),
    ).toBeVisible();
    await expect(warning).toBeVisible();
    let refreshRequested = false;
    await page.route('**/dashboard*', async (route) => {
      if (route.request().headers().rsc === '1') {
        refreshRequested = true;
        await refreshMayFinish;
      }
      await route.continue();
    });
    await page
      .getByRole('button', { name: 'Reintentar actualización', exact: true })
      .click();
    await expect.poll(() => refreshRequested).toBe(true);
    await agenda(page)
      .getByRole('button', { name: 'Ver los 5 movimientos' })
      .click();
    await expect(
      page.getByRole('dialog').getByText(/Movimiento 5/),
    ).toBeVisible();
    releaseRefresh();
    await expect(warning).toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(agenda(page).getByText(/Movimiento 5/)).toHaveCount(0);
  } finally {
    releaseRefresh();
    removeFault();
  }
});
