// Run against an already started, disposable local Supabase workdir.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const [workdir] = process.argv.slice(2);
assert.ok(workdir, 'Pass a disposable Supabase workdir');
const config = readFileSync(`${workdir}/supabase/config.jsonc`, 'utf8');
const project = config.match(/"project_id":\s*"([a-z0-9_-]+)"/)?.[1];
assert.match(project ?? '', /^obligationsreview[a-z0-9_-]*$/);
const status = JSON.parse(
  execFileSync('supabase', ['--workdir', workdir, 'status', '-o', 'json'], {
    stdio: ['ignore', 'pipe', 'ignore'],
  }),
);
assert.equal(new URL(status.API_URL).hostname, '127.0.0.1');
assert.notEqual(new URL(status.API_URL).port, '54321');

const client = (key) =>
  createClient(status.API_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
const admin = client(status.SERVICE_ROLE_KEY);
const user = client(status.ANON_KEY);
const credentials = {
  email: `obligations-${randomUUID()}@example.test`,
  password: randomUUID(),
};
const created = await admin.auth.admin.createUser({
  ...credentials,
  email_confirm: true,
  user_metadata: {
    legal: {
      terms: '1',
      privacy: '1',
      adult: true,
      accepted: true,
      authorized: true,
    },
  },
});
assert.ifError(created.error);
const login = await user.auth.signInWithPassword(credentials);
assert.ifError(login.error);
const token = login.data.session.access_token;
const claims = Buffer.from(token.split('.')[1], 'base64url').toString('utf8');

function sql(statement) {
  return execFileSync(
    'docker',
    [
      'exec',
      '-i',
      `supabase_db_${project}`,
      'psql',
      '-XqAt',
      '-U',
      'postgres',
      '-d',
      'postgres',
      '-v',
      'ON_ERROR_STOP=1',
      '-v',
      `claims=${claims}`,
    ],
    {
      input: `begin;
set local role authenticated;
set local request.jwt.claims = :'claims';
${statement}
commit;`,
      encoding: 'utf8',
    },
  ).trim();
}

const rpcNames = ['get_finance_snapshot', 'get_obligations_snapshot'];
const fields = {
  credits: [
    'id',
    'category_id',
    'title',
    'creditor_name',
    'installment_count',
    'state',
  ],
  accounts: [
    'id',
    'category_id',
    'title',
    'counterparty_name',
    'type',
    'initial_amount',
    'remaining_balance',
    'due_date',
    'state',
  ],
  installments: [
    'id',
    'credit_id',
    'installment_number',
    'due_date',
    'total_amount',
    'state',
  ],
};

function projectLegacy(snapshot) {
  const projected = { today: snapshot.today };
  for (const [collection, keys] of Object.entries(fields)) {
    projected[collection] = snapshot[collection].map((row) =>
      Object.fromEntries(keys.map((key) => [key, row[key]])),
    );
  }
  const referenced = new Set(
    [...snapshot.credits, ...snapshot.accounts].map((row) => row.category_id),
  );
  projected.categories = snapshot.categories
    .filter(({ id }) => referenced.has(id))
    .map(({ id, name }) => ({ id, name }))
    .sort((a, b) => a.id.localeCompare(b.id));
  return projected;
}

async function readHttp(rpc) {
  const start = performance.now();
  const response = await fetch(`${status.API_URL}/rest/v1/rpc/${rpc}`, {
    method: 'POST',
    headers: {
      apikey: status.ANON_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'Accept-Encoding': 'identity',
    },
    body: '{}',
  });
  const headersMs = performance.now() - start;
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-encoding'), null);
  const body = Buffer.from(await response.arrayBuffer());
  return { body, headersMs, totalMs: performance.now() - start };
}

function timings(values) {
  const ordered = values.toSorted((a, b) => a - b);
  const quantile = (q) =>
    Number(ordered[Math.ceil(q * ordered.length) - 1].toFixed(3));
  return { p50: quantile(0.5), p95: quantile(0.95) };
}

async function measure(phase, scenario) {
  assert.ifError((await user.rpc('refresh_my_financial_state')).error);
  const samples = Object.fromEntries(rpcNames.map((name) => [name, []]));
  for (let round = 0; round < 33; round++) {
    for (const name of round % 2 ? rpcNames.toReversed() : rpcNames) {
      const sample = await readHttp(name);
      if (round >= 3) samples[name].push(sample);
    }
  }
  const legacy = JSON.parse(samples.get_finance_snapshot[0].body);
  const compact = JSON.parse(samples.get_obligations_snapshot[0].body);
  assert.deepEqual(compact, projectLegacy(legacy));
  writeFileSync(
    `${workdir}/obligations-fixture-${phase}.json`,
    JSON.stringify({ legacy, compact }),
  );
  const report = JSON.stringify(
    {
      scenario,
      parity: 'all projected fields and ordered rows match',
      results: rpcNames.map((rpc) => {
        const { body } = samples[rpc][0];
        const snapshot = JSON.parse(body);
        const executionTimes = Array.from(
          { length: 33 },
          () =>
            JSON.parse(
              sql(`explain (analyze, format json, timing off)
          select public.${rpc}();`),
            )[0]['Execution Time'],
        ).slice(3);
        return {
          rpc,
          bytes: body.length,
          collections: Object.fromEntries(
            Object.entries(snapshot)
              .filter(([, value]) => Array.isArray(value))
              .map(([key, value]) => [
                key,
                {
                  rows: value.length,
                  bytes: Buffer.byteLength(JSON.stringify(value)),
                },
              ]),
          ),
          sqlExecutionMs: timings(executionTimes),
          httpHeadersMs: timings(
            samples[rpc].map(({ headersMs }) => headersMs),
          ),
          httpTotalMs: timings(samples[rpc].map(({ totalMs }) => totalMs)),
        };
      }),
    },
    null,
    2,
  );
  process.stdout.write(`${report}\n`);
}

sql(`
select public.create_simple_account('Abierta ' || n, null, null,
  (select id from public.categories where is_system and entity_scope = 'SIMPLE_ACCOUNT' order by id limit 1),
  (case when n % 2 = 0 then 'ACCOUNT_PAYABLE' else 'ACCOUNT_RECEIVABLE' end)::public.simple_account_type,
  125.49, public.current_business_date() + n - 5)
from generate_series(1,8) n;
select public.create_credit('Activo ' || n, null, null, null, 200.98, 0, 'PERIODIC', 2,
  public.current_business_date() - 15, public.current_business_date() + n - 2)
from generate_series(1,2) n;
`);
await measure('A', 'A: 12 obligaciones abiertas');
sql(`
select public.create_simple_account('Pagada ' || n, null, null, null, 'ACCOUNT_RECEIVABLE',
  50.49, public.current_business_date()-90, 50.49, public.current_business_date()-90)
from generate_series(1,150) n;
select public.create_credit('Cerrado ' || n, null, null, null, null, null, null, 2,
  public.current_business_date()-180, public.current_business_date()-150, 2,
  public.current_business_date()-100, gen_random_uuid(), 'KNOWN', 15.49)
from generate_series(1,150) n;
select public.create_income('Recibido ' || n, null, null, 77.49,
  public.current_business_date()-90, false, null, true)
from generate_series(1,200) n;
`);
await measure(
  'B',
  'B: las mismas 12 abiertas + 500 entidades históricas cerradas',
);
