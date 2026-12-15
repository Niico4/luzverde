import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { runInNewContext } from 'node:vm';
import { gzipSync } from 'node:zlib';
import { chromium, devices } from '@playwright/test';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';

import { todayInBogota } from '../src/lib/dates.ts';

const app = 'http://127.0.0.1:3131';
const auditWorkdir = process.env.AUDIT_SUPABASE_WORKDIR;
const upstream = auditWorkdir
  ? 'http://127.0.0.1:54521'
  : 'http://127.0.0.1:54321';
const gateway = 'http://127.0.0.1:54329';
const status = JSON.parse(
  execFileSync(
    'pnpm',
    [
      'exec',
      'supabase',
      ...(auditWorkdir ? ['--workdir', auditWorkdir] : []),
      'status',
      '-o',
      'json',
    ],
    {
      stdio: ['ignore', 'pipe', 'ignore'],
    },
  ),
);
if (
  status.API_URL !== upstream ||
  !status.SECRET_KEY ||
  !status.PUBLISHABLE_KEY
) {
  throw new Error('Se requiere Supabase local con claves de desarrollo.');
}
const localFetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.origin !== upstream)
    throw new Error('Destino fuera del stack local.');
  return fetch(input, { ...init, redirect: 'error' });
};
const emit = (row) => process.stdout.write(`${JSON.stringify(row)}\n`);
const ms = (value) => Math.round(value * 10) / 10;
const localEnv = {
  ...process.env,
  NEXT_TELEMETRY_DISABLED: '1',
  NEXT_PUBLIC_APP_URL: app,
  NEXT_PUBLIC_SUPABASE_URL: gateway,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY,
  SUPABASE_SECRET_KEY: status.SECRET_KEY,
};

async function offlineBuild(fontPath) {
  const font = readFileSync(fontPath);
  const directory = mkdtempSync(join(tmpdir(), 'luzverde-font-'));
  const server = createServer((_request, response) => {
    response.setHeader('content-type', 'font/woff2');
    response.end(font);
  });
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    const mock = join(directory, 'fonts.cjs');
    const css = `/* latin */\n@font-face { font-family: "DM Sans"; font-style: normal; font-weight: 100 1000; src: url(http://127.0.0.1:${server.address().port}/dm.woff2) format("woff2"); }`;
    writeFileSync(
      mock,
      `module.exports=${JSON.stringify({
        'https://fonts.googleapis.com/css2?family=DM+Sans:wght@100..1000&display=swap':
          css,
      })}`,
    );
    await new Promise((resolve, reject) => {
      const build = spawn('pnpm', ['build'], {
        env: { ...localEnv, NEXT_FONT_GOOGLE_MOCKED_RESPONSES: mock },
        stdio: ['ignore', process.stderr, 'inherit'],
      });
      build.once('error', reject);
      build.once('exit', (code) => {
        if (code === 0) resolve();
        else reject(new Error('Falló el build de producción.'));
      });
    });
  } finally {
    server.close();
    rmSync(directory, { recursive: true });
  }
}

function buildArtifacts() {
  for (const route of [
    'dashboard',
    'dashboard/metrics',
    'obligations',
    'incomes',
    'notifications',
    'settings',
    'accounts/[id]',
    'credits/[id]',
  ]) {
    const base = `.next/server/app/(app)/${route}`;
    const build = JSON.parse(
      readFileSync(`${base}/page/build-manifest.json`, 'utf8'),
    );
    const sandbox = {};
    runInNewContext(
      readFileSync(`${base}/page_client-reference-manifest.js`, 'utf8'),
      sandbox,
    );
    const [manifest] = Object.values(sandbox.__RSC_MANIFEST);
    const referenced = Object.values(manifest.clientModules)
      .flatMap(({ chunks }) => chunks)
      .filter((chunk) => typeof chunk === 'string' && chunk.endsWith('.js'))
      .map((chunk) => chunk.replace(/^\/_next\//, ''));
    emit({
      kind: 'build-js',
      route,
      bootstrap: size(new Set(build.rootMainFiles)),
      manifestUnion: size(new Set([...build.rootMainFiles, ...referenced])),
    });
  }
  function size(files) {
    let bytes = 0;
    let gzip = 0;
    for (const file of files) {
      const chunk = readFileSync(join('.next', file));
      bytes += chunk.length;
      gzip += gzipSync(chunk).length;
    }
    return { files: files.size, bytes, gzip };
  }
}
let trace = [];
let extraDelay = 0;
const proxy = createServer((incoming, outgoing) => {
  const started = performance.now();
  const target = new URL(incoming.url, upstream);
  if (target.origin !== upstream) {
    outgoing.writeHead(400).end();
    return;
  }
  // Only service and operation; never query strings, headers or payloads.
  const operation = new URL(incoming.url, gateway).pathname
    .split('/')
    .slice(1, 5)
    .join('/');
  const span = { operation, method: incoming.method, start: started, bytes: 0 };
  trace.push(span);
  const forwarded = request(
    target,
    {
      method: incoming.method,
      headers: { ...incoming.headers, host: new URL(upstream).host },
    },
    async (response) => {
      span.upstreamHeadersMs = ms(performance.now() - started);
      span.status = response.statusCode;
      if (extraDelay) await pause(extraDelay);
      outgoing.writeHead(response.statusCode, response.headers);
      response.on('data', (chunk) => {
        span.bytes += chunk.length;
      });
      response.on('end', () => {
        span.ms = ms(performance.now() - started);
      });
      response.pipe(outgoing);
    },
  );
  forwarded.on('error', () => outgoing.writeHead(502).end());
  incoming.pipe(forwarded);
});

function spans(since) {
  return trace.map(({ start, ...span }) => ({
    ...span,
    offset: ms(start - since),
  }));
}

async function session(email, password) {
  const cookies = new Map();
  const client = createServerClient(upstream, status.PUBLISHABLE_KEY, {
    // Supabase SSR derives the cookie name from the hostname, shared by both ports.
    global: { fetch: localFetch },
    cookies: {
      getAll: () => [...cookies.values()],
      setAll: (updated) => {
        for (const cookie of updated) cookies.set(cookie.name, cookie);
      },
    },
  });
  if ((await client.auth.signInWithPassword({ email, password })).error) {
    throw new Error(
      'No se pudo iniciar una sesión sintética; preparar demo:local.',
    );
  }
  return { client, cookies: [...cookies.values()] };
}

async function httpSample(label, path, cookies, profile, network, index) {
  trace = [];
  const start = performance.now();
  const response = await fetch(app + path, {
    headers: {
      cookie: cookies
        .map(({ name, value }) => `${name}=${encodeURIComponent(value)}`)
        .join('; '),
    },
    redirect: 'manual',
  });
  const headers = performance.now();
  const bytes = (await response.arrayBuffer()).byteLength;
  emit({
    kind: 'http',
    label,
    profile,
    network,
    index,
    bytes,
    status: response.status,
    ttfb: ms(headers - start),
    total: ms(performance.now() - start),
    spans: spans(start),
  });
  return response.status;
}

async function componentSamples(profile, fixture, week) {
  // Authenticate via a genuine session, retaining the normal PostgREST role and RLS.
  const { data, error } = await fixture.client.auth.getSession();
  if (error || !data.session) throw new Error('No hay sesión para el fixture.');
  const headers = {
    apikey: status.PUBLISHABLE_KEY,
    authorization: `Bearer ${data.session.access_token}`,
    'content-type': 'application/json',
  };
  const operations = [
    ['identity', '/auth/v1/user'],
    ['legal', '/rest/v1/rpc/has_current_acceptance', {}],
    [
      'profile',
      `/rest/v1/users?select=first_name,last_name,email,avatar_url&id=eq.${data.session.user.id}`,
    ],
    ['maintenance', '/rest/v1/rpc/refresh_my_financial_state', {}],
    ['unread', '/rest/v1/notifications?select=id&is_read=eq.false'],
    ['overview', '/rest/v1/rpc/get_finance_overview_snapshot', {}],
    ['snapshot', '/rest/v1/rpc/get_finance_snapshot', {}],
    ['agenda', '/rest/v1/rpc/get_agenda_week_snapshot', { p_week_start: week }],
    ['incomes', '/rest/v1/rpc/get_income_snapshot', {}],
    [
      'notification-history',
      '/rest/v1/rpc/notification_history',
      { p_page: 1 },
    ],
    ['preferences', '/rest/v1/notification_preferences?select=email_enabled'],
  ];
  for (let index = 0; index < 31; index++) {
    for (const [label, path, body] of operations) {
      const start = performance.now();
      const response = await localFetch(upstream + path, {
        method: label === 'unread' ? 'HEAD' : body ? 'POST' : 'GET',
        headers:
          label === 'unread' ? { ...headers, prefer: 'count=exact' } : headers,
        body: body ? JSON.stringify(body) : undefined,
      });
      const bytes = (await response.arrayBuffer()).byteLength;
      emit({
        kind: 'component',
        profile,
        label,
        index,
        bytes,
        status: response.status,
        total: ms(performance.now() - start),
      });
    }
  }
}

async function mutationSamples(fixture) {
  const account = {
    p_title: 'Cuenta sintética',
    p_description: null,
    p_counterparty_name: null,
    p_category_id: null,
    p_type: 'ACCOUNT_PAYABLE',
    p_amount: '200.99',
    p_due_date: todayInBogota(),
  };
  for (let index = 0; index < 21; index++) {
    const id = await measure('create_simple_account', {
      ...account,
      p_request_id: randomUUID(),
    });
    await measure('update_simple_account', {
      ...account,
      p_account_id: id,
      p_title: 'Cuenta sintética editada',
    });
    await measure('pay_simple_account', {
      p_account_id: id,
      p_amount: account.p_amount,
      p_idempotency_key: randomUUID(),
    });
    await measure('update_notification_preferences', {
      p_email_enabled: index % 2 === 0,
    });
    async function measure(label, args) {
      const start = performance.now();
      const { data, status, error } = await fixture.client.rpc(label, args);
      emit({
        kind: 'mutation-rpc',
        label,
        index,
        status,
        total: ms(performance.now() - start),
      });
      if (error) throw new Error(`${label}: ${error.code}`);
      return data;
    }
  }
}

async function browserSamples(browser, fixture, profile, mobile) {
  const context = await browser.newContext({
    ...devices[mobile ? 'Pixel 7' : 'Desktop Chrome'],
  });
  try {
    await context.addCookies(
      fixture.cookies.map(({ name, value }) => ({ name, value, url: app })),
    );
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    if (mobile) {
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: 150,
        downloadThroughput: 200_000,
        uploadThroughput: 93_750,
      });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    }
    await page.addInitScript(
      ({ diagnostics }) => {
        window.audit = { lcp: 0, cls: 0, longTasks: 0, longest: 0 };
        window.auditTimers = [];
        if (diagnostics) {
          const originalSetTimeout = window.setTimeout;
          window.setTimeout = function (handler, delay, ...args) {
            const scheduled = performance.now();
            return originalSetTimeout.call(
              this,
              function (...callbackArgs) {
                window.auditTimers.push({
                  delay,
                  scheduled,
                  fired: performance.now(),
                });
                if (typeof handler === 'function') {
                  return handler.apply(this, callbackArgs);
                }
              },
              delay,
              ...args,
            );
          };
        }
        let shiftStart = 0;
        let lastShift = 0;
        let shiftScore = 0;
        for (const type of [
          'largest-contentful-paint',
          'layout-shift',
          'longtask',
        ]) {
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              if (type === 'largest-contentful-paint')
                window.audit.lcp = entry.startTime;
              if (type === 'layout-shift' && !entry.hadRecentInput) {
                if (
                  !shiftScore ||
                  entry.startTime - lastShift >= 1000 ||
                  entry.startTime - shiftStart >= 5000
                ) {
                  shiftStart = entry.startTime;
                  shiftScore = 0;
                }
                lastShift = entry.startTime;
                shiftScore += entry.value;
                window.audit.cls = Math.max(window.audit.cls, shiftScore);
              }
              if (type === 'longtask') {
                window.audit.longTasks++;
                window.audit.longest = Math.max(
                  window.audit.longest,
                  entry.duration,
                );
              }
            }
          }).observe({ type, buffered: true });
        }
      },
      { diagnostics: process.env.AUDIT_NAV_DIAGNOSTICS === '1' },
    );
    const network = mobile ? 'mobile' : 'loopback';
    await page.goto(`${app}/dashboard`);
    await page.getByRole('heading', { name: 'Tu semana' }).waitFor();
    await page.waitForLoadState('networkidle');
    const initial = await page.evaluate(() => {
      const [nav] = performance.getEntriesByType('navigation');
      const js = performance
        .getEntriesByType('resource')
        .filter(({ name }) => new URL(name).pathname.endsWith('.js'));
      return {
        ...window.audit,
        fcp: performance.getEntriesByName('first-contentful-paint')[0]
          ?.startTime,
        ttfb: nav.responseStart,
        jsCount: js.length,
        jsTransfer: js.reduce((sum, entry) => sum + entry.transferSize, 0),
        jsDecoded: js.reduce((sum, entry) => sum + entry.decodedBodySize, 0),
      };
    });
    emit({ kind: 'browser-initial', network, profile, ...initial });

    if (process.env.AUDIT_FORMS === '1' && profile === 'empty') {
      await formSamples(page, network);
    }

    for (const [label, path, heading] of [
      ['obligations', '/obligations', 'Obligaciones'],
      ['incomes', '/incomes', 'Ingresos'],
      ['dashboard', '/dashboard', 'Tu semana'],
    ]) {
      for (let index = 0; index < 4; index++) {
        if (index > 0) {
          const reset = path === '/dashboard' ? '/incomes' : '/dashboard';
          await page.locator(`a[href="${reset}"]:visible`).first().click();
          await page.waitForURL(app + reset);
          await page.waitForLoadState('networkidle');
        }
        await page.evaluate(
          ({ path, heading, diagnostics }) => {
            window.auditNavigation = null;
            window.auditNav = null;
            document.addEventListener(
              'click',
              function start(event) {
                if (event.target.closest?.('a')?.pathname !== path) return;
                document.removeEventListener('click', start, true);
                const clicked = performance.now();
                const nav = { pathChangedAt: null, headingAt: null };
                let sampler = null;
                if (diagnostics) {
                  nav.clickedAbs = clicked;
                  nav.resources = [];
                  nav.longTasks = [];
                  nav.timeline = [];
                  nav.visibility = document.visibilityState;
                  const sample = () => {
                    const main = document.querySelector('main');
                    const text = main?.textContent ?? '';
                    const headingNode = [
                      ...document.querySelectorAll('main h1, main h2'),
                    ].find(
                      (node) =>
                        node.textContent.trim().replace(/\.$/, '') === heading,
                    );
                    nav.timeline.push({
                      at: Math.round(performance.now() - clicked),
                      loading: text.includes('Cargando pantalla'),
                      heading: Boolean(headingNode),
                      rects: headingNode?.getClientRects().length ?? 0,
                      length: text.length,
                      path: location.pathname,
                    });
                  };
                  sampler = setInterval(sample, 25);
                  sample();
                  new PerformanceObserver((list) => {
                    for (const entry of list.getEntries()) {
                      nav.resources.push({
                        name: new URL(entry.name).pathname,
                        at: performance.now() - clicked,
                        start: entry.startTime - clicked,
                        duration: entry.duration,
                        type: entry.initiatorType,
                      });
                    }
                  }).observe({ type: 'resource' });
                  new PerformanceObserver((list) => {
                    for (const entry of list.getEntries()) {
                      nav.longTasks.push({
                        at: entry.startTime - clicked,
                        duration: entry.duration,
                      });
                    }
                  }).observe({ type: 'longtask' });
                }
                window.auditNav = nav;
                function check() {
                  if (
                    diagnostics &&
                    nav.pathChangedAt === null &&
                    location.pathname === path
                  ) {
                    nav.pathChangedAt = performance.now() - clicked;
                  }
                  const target = [
                    ...document.querySelectorAll('main h1, main h2'),
                  ].find(
                    (node) =>
                      node.textContent.trim().replace(/\.$/, '') === heading &&
                      node.getClientRects().length,
                  );
                  if (location.pathname === path && target) {
                    if (diagnostics)
                      nav.headingAt = performance.now() - clicked;
                    window.auditNavigation = performance.now() - clicked;
                    if (sampler) clearInterval(sampler);
                  } else {
                    requestAnimationFrame(check);
                  }
                }
                requestAnimationFrame(check);
              },
              true,
            );
          },
          {
            path,
            heading,
            diagnostics: process.env.AUDIT_NAV_DIAGNOSTICS === '1',
          },
        );
        trace = [];
        const start = performance.now();
        await page.locator(`a[href="${path}"]:visible`).first().click();
        await page.waitForFunction(
          () => typeof window.auditNavigation === 'number',
        );
        const visible = ms(await page.evaluate(() => window.auditNavigation));
        await pause(500);
        emit({
          kind: 'navigation',
          label,
          network,
          profile,
          index,
          visible,
          spans: spans(start),
          ...(process.env.AUDIT_NAV_DIAGNOSTICS === '1'
            ? {
                diagnostics: await page.evaluate(() => {
                  const nav = window.auditNav;
                  if (!nav) return null;
                  const { clickedAbs, ...rest } = nav;
                  return {
                    ...rest,
                    timers: window.auditTimers
                      .filter(({ scheduled }) => scheduled >= clickedAbs)
                      .map(({ delay, scheduled, fired }) => ({
                        delay,
                        at: Math.round(scheduled - clickedAbs),
                        fired: Math.round(fired - clickedAbs),
                      })),
                  };
                }),
              }
            : {}),
        });
      }
    }
    if (!mobile && profile === 'demo' && process.env.AUDIT_MUTATIONS === '1') {
      await mutations(page, fixture, network);
    }
  } finally {
    await context.close();
  }
}

async function formSamples(page, network) {
  const requests = [];
  const pending = new Map();
  const started = (req) => {
    const url = new URL(req.url());
    if (url.origin !== app) return;
    const headers = req.headers();
    const type = headers['next-action']
      ? 'action'
      : headers['next-router-prefetch'] ||
          headers['next-router-segment-prefetch']
        ? 'prefetch'
        : headers.rsc
          ? 'rsc'
          : url.pathname.endsWith('.js')
            ? 'js'
            : 'other';
    const row = { path: url.pathname, type, start: performance.now() };
    requests.push(row);
    pending.set(req, row);
  };
  const finished = (req) => {
    const row = pending.get(req);
    if (row) row.end = performance.now();
    pending.delete(req);
  };
  page.on('request', started);
  page.on('requestfinished', finished);
  page.on('requestfailed', finished);
  const samples = Number(process.env.AUDIT_FORM_SAMPLES ?? 10);
  function report(label, index, start, visible, milestones = {}) {
    emit({
      kind: 'form',
      label,
      network,
      index,
      visible: ms(visible),
      ...milestones,
      requests: requests.map(({ start: requestStart, end, ...row }) => ({
        ...row,
        offset: ms(requestStart - start),
        end: end === undefined ? null : ms(end - start),
      })),
      spans: spans(start),
    });
  }
  try {
    for (let index = 0; index < samples; index++) {
      for (const [label, link, field] of [
        ['accounts', 'Nueva cuenta simple', /Nombre de la cuenta/],
        ['credits', 'Nuevo crédito', /Nombre del crédito/],
        ['incomes', 'Nuevo ingreso', /Nombre del ingreso/],
      ]) {
        if (!page.url().endsWith('/dashboard')) {
          await page.locator('a[href="/dashboard"]:visible').first().click();
          await page.waitForURL(`${app}/dashboard`);
          await page.getByRole('heading', { name: 'Tu semana' }).waitFor();
        }
        await page.waitForLoadState('networkidle');
        requests.length = 0;
        trace = [];
        const start = performance.now();
        await page.getByRole('button', { name: 'Anotar' }).click();
        const option = page.getByRole('link', { name: new RegExp(link) });
        await option.waitFor();
        const menu = performance.now();
        await option.click();
        const input = page.getByRole('textbox', { name: field });
        await input.pressSequentially('L');
        if ((await input.inputValue()) !== 'L') {
          throw new Error(`El campo no aceptó la primera entrada: ${label}`);
        }
        const visible = performance.now() - start;
        await page.waitForLoadState('networkidle');
        report(label, index, start, visible, { menu: ms(menu - start) });
      }
    }
    await page.goto(`${app}/settings/categories`);
    for (let index = 0; index < samples; index++) {
      const name = `Categoría ${randomUUID().slice(0, 8)}`;
      await page
        .getByRole('textbox', { name: 'Nombre de la categoría' })
        .fill(name);
      await page.waitForLoadState('networkidle');
      requests.length = 0;
      trace = [];
      const start = performance.now();
      await page.getByRole('button', { name: 'Crear categoría' }).click();
      await page.getByText(name, { exact: true }).waitFor();
      const visible = performance.now() - start;
      await page.waitForLoadState('networkidle');
      report('create-category', index, start, visible);
    }
    await page.goto(`${app}/dashboard`);
  } finally {
    page.off('request', started);
    page.off('requestfinished', finished);
    page.off('requestfailed', finished);
  }
}

async function listPrefetchSamples(browser, fixture) {
  for (const device of ['Desktop Chrome', 'Pixel 7']) {
    for (let index = 0; index < 5; index++) {
      const context = await browser.newContext(devices[device]);
      try {
        await context.addCookies(
          fixture.cookies.map(({ name, value }) => ({ name, value, url: app })),
        );
        const page = await context.newPage();
        for (const [path, heading] of [
          ['/obligations?view=accounts', 'Obligaciones'],
          ['/incomes', 'Ingresos'],
        ]) {
          const requests = [];
          const collect = (req) => {
            const headers = req.headers();
            if (headers.rsc) {
              requests.push({
                path: new URL(req.url()).pathname,
                prefetch: Boolean(
                  headers['next-router-prefetch'] ||
                    headers['next-router-segment-prefetch'],
                ),
              });
            }
          };
          page.on('request', collect);
          trace = [];
          const start = performance.now();
          await page.goto(app + path);
          await page
            .getByRole('heading', { name: heading, exact: true })
            .waitFor();
          await page.waitForLoadState('networkidle');
          const detail = page
            .locator(
              'main a[href^="/accounts/"]:not([href="/accounts/new"]), main a[href^="/incomes/"]:not([href="/incomes/new"])',
            )
            .first();
          await detail.waitFor();
          const target = await detail.getAttribute('href');
          const idleRequests = [...requests];
          const idleSpans = spans(start);
          const clicked = performance.now();
          await detail.click();
          await page.waitForURL(app + target);
          await page.locator('main h1').first().waitFor();
          emit({
            kind: 'list-prefetch',
            device,
            index,
            path,
            idleRequests,
            idleSpans,
            detailVisible: ms(performance.now() - clicked),
            clickedRequests: requests.slice(idleRequests.length),
          });
          page.off('request', collect);
        }
      } finally {
        await context.close();
      }
    }
  }
}

async function mutations(page, fixture, network) {
  let requests;
  let started;
  const pending = new Map();
  page.on('request', (req) => {
    const url = new URL(req.url());
    if (!requests || url.origin !== app || url.pathname.startsWith('/_next/'))
      return;
    const headers = req.headers();
    const type = headers['next-action']
      ? 'action'
      : headers['next-router-prefetch'] ||
          headers['next-router-segment-prefetch']
        ? 'prefetch'
        : headers.rsc || url.searchParams.has('_rsc')
          ? 'rsc'
          : req.isNavigationRequest()
            ? 'document'
            : 'other';
    const row = {
      type,
      method: req.method(),
      offset: ms(performance.now() - started),
    };
    requests.push(row);
    pending.set(req, row);
  });
  for (const event of ['requestfinished', 'requestfailed']) {
    page.on(event, (req) => {
      const row = pending.get(req);
      if (!row) return;
      row.end = ms(performance.now() - started);
      pending.delete(req);
    });
  }
  for (let index = 0; index < 10; index++) {
    const { data: income, error } = await fixture.client.rpc('create_income', {
      p_title: 'Ingreso sintético de auditoría',
      p_description: null,
      p_category_id: null,
      p_amount: '200.99',
      p_scheduled_date: todayInBogota(),
      p_is_recurring: false,
      p_frequency: null,
      p_received: false,
      p_request_id: randomUUID(),
    });
    if (error) throw new Error(`Fixture de ingreso: ${error.code}`);
    await page.goto(`${app}/incomes/${income}`);
    await page
      .getByRole('button', { name: 'Registrar ingreso recibido' })
      .click();
    const receiveDialog = page.getByRole('alertdialog', {
      name: '¿Registrar ingreso recibido?',
    });
    await receiveDialog.waitFor();
    await measure('receive-income', async () => {
      await page.getByRole('button', { name: 'Confirmar recepción' }).click();
      await page
        .getByText('Ingreso registrado como recibido.', { exact: true })
        .waitFor();
      await receiveDialog.waitFor({ state: 'hidden' });
    });
    await page.goto(`${app}/accounts/new`);
    await page
      .getByRole('textbox', { name: /Nombre de la cuenta/ })
      .fill('Cuenta sintética de auditoría');
    await page.getByLabel('Persona o entidad').fill('Entidad sintética');
    await page.getByRole('textbox', { name: /Importe total/ }).fill('200,99');
    await measure('create-account', async () => {
      await page.getByRole('button', { name: 'Crear cuenta' }).click();
      await page.waitForURL(/\/accounts\/[0-9a-f-]+$/);
      await page
        .getByRole('heading', { name: 'Cuenta sintética de auditoría' })
        .waitFor();
    });
    await measure('open-payment', async () => {
      await page.getByRole('button', { name: 'Registrar pago' }).click();
      await page.getByRole('dialog').waitFor();
    });
    await measure('confirm-payment', async () => {
      await page.getByRole('button', { name: 'Confirmar pago' }).click();
      await page.getByText('Cuenta pagada', { exact: true }).first().waitFor();
    });
    async function measure(label, action) {
      trace = [];
      const start = performance.now();
      started = start;
      requests = [];
      await action();
      const visible = ms(performance.now() - start);
      await pause(450);
      for (let retry = 0; pending.size && retry < 40; retry++) await pause(50);
      emit({
        kind: 'interaction',
        label,
        network,
        index,
        visible,
        requests,
        spans: spans(start),
      });
      requests = null;
      pending.clear();
    }
  }
}

const admin = createClient(upstream, status.SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: localFetch },
});
if (process.env.AUDIT_LOCAL_WOFF2)
  await offlineBuild(process.env.AUDIT_LOCAL_WOFF2);
if (process.env.AUDIT_BUILD_ONLY === '1') process.exit(0);
buildArtifacts();
if (process.env.AUDIT_SEED_DEMO === '1') {
  const result = await admin.auth.admin.createUser({
    email: `demo-${todayInBogota()}@example.com`,
    password: 'LuzVerde-Demo-Local1',
    email_confirm: true,
    user_metadata: {
      first_name: 'Mariana',
      last_name: 'Demo',
      legal: {
        adult: true,
        accepted: true,
        authorized: true,
        terms: '1',
        privacy: '1',
      },
    },
  });
  if (result.error && result.error.code !== 'email_exists') {
    throw new Error('No se pudo preparar la cuenta de demostración local.');
  }
  const seed = spawnSync(
    process.execPath,
    ['--experimental-strip-types', 'scripts/demo-local.mjs'],
    {
      env: { ...process.env, npm_config_offline: 'true' },
      stdio: 'ignore',
    },
  );
  if (seed.status !== 0)
    throw new Error('Falló la carga de la demostración local.');
}
const email = `performance-${randomUUID()}@example.com`;
const password = randomUUID();
const created = await admin.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
  user_metadata: {
    first_name: 'Auditoría',
    last_name: 'Local',
    legal: {
      adult: true,
      accepted: true,
      authorized: true,
      terms: '1',
      privacy: '1',
    },
  },
});
if (created.error) throw new Error('No se pudo crear el fixture vacío local.');

let server;
let browser;
try {
  const empty = await session(email, password);
  const demo = await session(
    `demo-${todayInBogota()}@example.com`,
    'LuzVerde-Demo-Local1',
  );
  const { data: account } = await demo.client
    .from('simple_accounts')
    .select('id')
    .limit(1)
    .maybeSingle();
  const { data: credit } = await demo.client
    .from('credits')
    .select('id')
    .limit(1)
    .maybeSingle();
  const monday = new Date(`${todayInBogota()}T00:00:00Z`);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const week = monday.toISOString().slice(0, 10);
  const paths = [
    ['dashboard', '/dashboard'],
    ['agenda', `/api/agenda?week=${week}`],
    ['obligations', '/obligations'],
    ['credits', '/obligations?view=credits'],
    ['accounts', '/obligations?view=accounts'],
    ['incomes', '/incomes'],
    ['notifications', '/notifications'],
    ['settings', '/settings'],
  ];
  await new Promise((resolve, reject) => {
    proxy.once('error', reject);
    proxy.listen(54329, '127.0.0.1', resolve);
  });
  server = spawn(
    process.execPath,
    [
      'node_modules/next/dist/bin/next',
      'start',
      '-H',
      '127.0.0.1',
      '-p',
      '3131',
    ],
    {
      env: localEnv,
      stdio: ['ignore', 'pipe', 'ignore'],
    },
  );
  await new Promise((resolve, reject) => {
    server.once('exit', () => reject(new Error('Next no pudo iniciar.')));
    server.stdout.on('data', (chunk) => {
      if (chunk.toString().includes('Ready')) resolve();
    });
  });
  // Record the first request to the fresh Next process before the steady-state samples.
  const initial = await httpSample(
    'dashboard',
    '/dashboard',
    empty.cookies,
    'empty',
    'process-cold',
    0,
  );
  if (process.env.AUDIT_BROWSER_ONLY !== '1') {
    await componentSamples('empty', empty, week);
    await componentSamples('demo', demo, week);
    const measuredPaths =
      initial === 200
        ? paths
        : paths.filter(([label]) => label === 'dashboard');
    for (const [profile, fixture, routes] of [
      ['empty', empty, measuredPaths],
      [
        'demo',
        demo,
        [
          ...measuredPaths,
          ...(initial === 200 && account
            ? [['account-detail/history', `/accounts/${account.id}`]]
            : []),
          ...(initial === 200 && credit
            ? [['credit-detail/history', `/credits/${credit.id}`]]
            : []),
        ],
      ],
    ]) {
      for (const delay of [0, 25]) {
        extraDelay = delay;
        for (let index = 0; index < (delay ? 12 : 20); index++) {
          for (const [label, path] of routes) {
            await httpSample(
              label,
              path,
              fixture.cookies,
              profile,
              delay ? '+25ms' : 'loopback',
              index,
            );
          }
        }
      }
    }
  }
  if (initial !== 200) {
    process.stderr.write(
      'El layout privado quedó bloqueado; se omite el recorrido de navegador.\n',
    );
  } else {
    extraDelay = 0;
    browser = await chromium.launch({
      args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
    });
    if (process.env.AUDIT_LIST_PREFETCH === '1') {
      await listPrefetchSamples(browser, demo);
    } else {
      await browserSamples(browser, empty, 'empty', false);
      await browserSamples(browser, demo, 'demo', false);
      await browserSamples(browser, empty, 'empty', true);
      await browserSamples(browser, demo, 'demo', true);
    }
  }
  if (
    process.env.AUDIT_MUTATIONS === '1' &&
    process.env.AUDIT_BROWSER_ONLY !== '1'
  ) {
    await mutationSamples(empty);
  }
} finally {
  await browser?.close();
  server?.kill();
  proxy.close();
  const result = await admin.auth.admin.deleteUser(created.data.user.id);
  if (result.error) {
    process.stderr.write(
      'El fixture permanece en el stack local: los pagos son inmutables.\n',
    );
  }
}
