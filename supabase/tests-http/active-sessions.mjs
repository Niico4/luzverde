import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';

// Run against a disposable local Docker stack: this creates synthetic users and ledger rows.
const workdir = process.argv[2];
const status = JSON.parse(
  execFileSync(
    'npx',
    [
      'supabase',
      ...(workdir ? ['--workdir', workdir] : []),
      'status',
      '-o',
      'json',
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ),
);
assert.equal(new URL(status.API_URL).hostname, '127.0.0.1');
const {
  API_URL: origin,
  ANON_KEY: publicKey,
  SERVICE_ROLE_KEY: adminKey,
} = status;

async function request(
  path,
  token,
  { body, headers, method = body === undefined ? 'GET' : 'POST' } = {},
) {
  const response = await fetch(`${origin}${path}`, {
    method,
    headers: {
      apikey: token === adminKey ? adminKey : publicKey,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      'Content-Type': 'application/json',
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {
    status: response.status,
    data: await response.json().catch(() => null),
  };
}

async function rpc(name, token, body = {}) {
  return request(`/rest/v1/rpc/${name}`, token, { body });
}

function expectInvalidSession(result, scenario) {
  assert.equal(result.status, 401, scenario);
  assert.equal(result.data.code, 'PT401', scenario);
  assert.equal(result.data.message, 'SESSION_INVALID', scenario);
}

function sessionClaims(token) {
  return JSON.parse(Buffer.from(token.split('.')[1], 'base64url'));
}

// GoTrue never issues these malformed claims. Sign the negative fixtures only
// with the secret from the loopback Docker stack checked above.
function localToken(claims) {
  assert.equal(typeof status.JWT_SECRET, 'string');
  const encode = (value) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  const payload = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}`;
  const signature = createHmac('sha256', status.JWT_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${signature}`;
}

async function login(user) {
  const result = await request('/auth/v1/token?grant_type=password', null, {
    body: user,
  });
  assert.equal(result.status, 200);
  return result.data;
}

async function fixture(label) {
  const user = {
    email: `sec01-${randomUUID()}@example.test`,
    password: `Sec01!${randomUUID()}`,
  };
  const created = await request('/auth/v1/admin/users', adminKey, {
    body: {
      ...user,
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
  });
  assert.equal(created.status, 200);
  const { access_token } = await login(user);
  const snapshot = await rpc('get_finance_snapshot', access_token);
  assert.equal(snapshot.status, 200);
  const today = snapshot.data.today;
  const income = await rpc('create_income', access_token, {
    p_title: label,
    p_description: null,
    p_category_id: null,
    p_amount: 12.34,
    p_scheduled_date: today,
  });
  assert.equal(income.status, 200);
  const ownerRows = await request(
    `/rest/v1/incomes?user_id=eq.${created.data.id}&select=id`,
    access_token,
  );
  assert.deepEqual(ownerRows, { status: 200, data: [{ id: income.data }] });
  return { user, token: access_token, id: ownerRows.data[0].id, today };
}

const a = await fixture('SEC-01 A');
const b = await fixture('SEC-01 B');
const sibling = await login(a.user);
const claimsA = sessionClaims(a.token);
const claimsB = sessionClaims(b.token);
assert.notEqual(
  sessionClaims(sibling.access_token).session_id,
  claimsA.session_id,
);

for (const [scenario, claims] of [
  ['missing sub', { ...claimsA, sub: undefined }],
  ['malformed sub', { ...claimsA, sub: 'bad-uuid' }],
  ['missing session ID', { ...claimsA, session_id: undefined }],
  ['malformed session ID', { ...claimsA, session_id: 'bad-uuid' }],
  ['wrong session owner', { ...claimsA, session_id: claimsB.session_id }],
]) {
  const token = localToken(claims);
  expectInvalidSession(await request('/rest/v1/incomes', token), scenario);
  expectInvalidSession(await rpc('get_finance_snapshot', token), scenario);
  expectInvalidSession(
    await rpc('get_finance_overview_snapshot', token),
    scenario,
  );
}

const expired = localToken({
  ...claimsA,
  exp: Math.floor(Date.now() / 1000) - 60,
});
assert.equal(
  (await request('/rest/v1/incomes', expired)).status,
  401,
  'expired JWT',
);
assert.equal(
  (await request('/rest/v1/incomes', `${a.token.slice(0, -4)}AAAA`)).status,
  401,
  'tampered JWT signature',
);

const date = new Date(`${a.today}T00:00:00Z`);
date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
const monday = date.toISOString().slice(0, 10);

for (const [actor, other] of [
  [a, b],
  [b, a],
]) {
  for (const relation of ['incomes', 'incomes_decimal']) {
    const own = await request(
      `/rest/v1/${relation}?id=eq.${actor.id}`,
      actor.token,
    );
    assert.equal(own.status, 200);
    assert.equal(own.data[0]?.id, actor.id);
    assert.deepEqual(
      await request(`/rest/v1/${relation}?id=eq.${other.id}`, actor.token),
      { status: 200, data: [] },
    );
  }
  const denied = await rpc('delete_income', actor.token, {
    p_income_id: other.id,
  });
  assert(denied.status >= 400);
  const agenda = await rpc('get_agenda_week_snapshot', actor.token, {
    p_week_start: monday,
  });
  assert.equal(agenda.status, 200);
  assert.deepEqual(
    agenda.data.incomes.map(({ id }) => id),
    [actor.id],
  );
  const overview = await rpc('get_finance_overview_snapshot', actor.token);
  assert.equal(overview.status, 200);
  assert.deepEqual(
    overview.data.incomes.map(({ id }) => id),
    [actor.id],
  );
}

const hidden = await request('/rest/v1/rpc/has_active_session', a.token, {
  headers: { 'Accept-Profile': 'luzverde_private' },
});
assert.equal(hidden.status, 406);
assert.equal(hidden.data.code, 'PGRST106');

for (const [role, token] of [
  ['anon', publicKey],
  ['authenticated', a.token],
  ['service_role', adminKey],
]) {
  for (const [schema, relation] of [
    ['auth', 'sessions'],
    ['vault', 'decrypted_secrets'],
    ['net', 'http_request_queue'],
    ['cron', 'job'],
  ]) {
    const result = await request(`/rest/v1/${relation}`, token, {
      headers: { 'Accept-Profile': schema },
    });
    assert.equal(result.status, 406, `${role} cannot expose ${schema}`);
    assert.equal(result.data.code, 'PGRST106');
  }
}

assert.equal(
  (await request('/rest/v1/incomes?select=id', publicKey)).status,
  401,
  'anon has no table grants',
);
for (const table of [
  'automation_runs',
  'financial_requests',
  'notification_deliveries',
  'notification_enqueue_keys',
  'email_dispatch_requests',
  'feedback_reports',
  'feedback_dispatch_requests',
]) {
  const path = `/rest/v1/${table}?select=*`;
  assert.equal((await request(path, publicKey)).status, 401, table);
  assert.equal((await request(path, a.token)).status, 403, table);
  assert.equal((await request(path, adminKey)).status, 403, table);
}
assert.equal(
  (await request('/rest/v1/incomes?select=id', adminKey)).status,
  403,
  'service_role cannot read the financial ledger directly',
);
assert.equal(
  (await request('/rest/v1/incomes', a.token, { body: {} })).status,
  403,
  'authenticated writes must use RPCs',
);
assert.equal(
  (await rpc('get_finance_snapshot', publicKey)).status,
  401,
  'anon cannot execute a product RPC',
);
assert.equal(
  (await rpc('get_finance_overview_snapshot', publicKey)).status,
  401,
);
assert.equal(
  (
    await rpc('generate_recurring_incomes', publicKey, {
      p_today: a.today,
      p_days: 1,
      p_user_id: a.id,
    })
  ).status,
  404,
  'anon cannot see internal generators',
);
assert.equal(
  (await rpc('get_finance_snapshot', adminKey)).status,
  403,
  'service_role cannot execute a user RPC',
);
assert.equal(
  (await rpc('get_finance_overview_snapshot', adminKey)).status,
  403,
);
assert.equal(
  (
    await rpc('generate_recurring_incomes', adminKey, {
      p_today: a.today,
      p_days: 1,
      p_user_id: a.id,
    })
  ).status,
  404,
  'service_role cannot execute internal generators',
);

const graph = (token) =>
  request('/graphql/v1', token, { body: { query: '{ __typename }' } });
const graphBefore = await graph(a.token);
assert.equal(graphBefore.status, 200);
assert(
  graphBefore.data.data ||
    graphBefore.data.errors?.some(
      ({ message }) => message === 'pg_graphql extension is not enabled.',
    ),
);
if (graphBefore.data.data) {
  for (const [actor, other] of [
    [a, b],
    [b, a],
  ]) {
    const visible = await request('/graphql/v1', actor.token, {
      body: {
        query: `{
          own: incomesCollection(filter: {id: {eq: "${actor.id}"}}) { edges { node { id } } }
          other: incomesCollection(filter: {id: {eq: "${other.id}"}}) { edges { node { id } } }
        }`,
      },
    });
    assert.equal(visible.status, 200);
    assert.deepEqual(visible.data, {
      data: {
        own: { edges: [{ node: { id: actor.id } }] },
        other: { edges: [] },
      },
    });
  }
}

const signedOut = await request('/auth/v1/logout?scope=local', a.token, {
  body: {},
});
assert.equal(signedOut.status, 204);
const deniedRequests = [
  await request('/rest/v1/incomes', a.token),
  await request('/rest/v1/incomes_decimal', a.token),
  await rpc('get_finance_snapshot', a.token),
  await rpc('get_finance_overview_snapshot', a.token),
  await rpc('get_agenda_week_snapshot', a.token, { p_week_start: monday }),
  await rpc('delete_income', a.token, { p_income_id: a.id }),
  await rpc('refresh_my_financial_state', a.token),
  await graph(a.token),
];
for (const rejected of deniedRequests) {
  expectInvalidSession(rejected, 'revoked session');
}

const renewed = await request('/auth/v1/token?grant_type=refresh_token', null, {
  body: { refresh_token: sibling.refresh_token },
});
assert.equal(renewed.status, 200);
assert.equal(
  sessionClaims(renewed.data.access_token).session_id,
  sessionClaims(sibling.access_token).session_id,
);
const stillVisible = await request(
  `/rest/v1/incomes?id=eq.${a.id}`,
  renewed.data.access_token,
);
assert.equal(stillVisible.status, 200);
assert.equal(stillVisible.data[0]?.id, a.id);
assert.equal((await rpc('get_finance_snapshot', b.token)).status, 200);

const recoveryLink = await request('/auth/v1/admin/generate_link', adminKey, {
  body: { type: 'recovery', email: a.user.email },
});
assert.equal(recoveryLink.status, 200);
assert.equal(typeof recoveryLink.data.hashed_token, 'string');
const recovery = await request('/auth/v1/verify', null, {
  body: { type: 'recovery', token_hash: recoveryLink.data.hashed_token },
});
assert.equal(recovery.status, 200);
const recoverySnapshot = await rpc(
  'get_finance_snapshot',
  recovery.data.access_token,
);
assert.equal(recoverySnapshot.status, 200);
assert.deepEqual(
  recoverySnapshot.data.incomes.map(({ id }) => id),
  [a.id],
);
const password = `Sec01-reset!${randomUUID()}`;
const changed = await request('/auth/v1/user', recovery.data.access_token, {
  method: 'PUT',
  body: { password },
});
assert.equal(changed.status, 200);
const afterReset = await login({ email: a.user.email, password });
assert.equal(
  (await rpc('get_finance_snapshot', afterReset.access_token)).status,
  200,
);
process.stdout.write(
  'SEC-01/SEC-04: owner isolation, role denials, private schemas, real logout, REST/RPC/GraphQL, expired/tampered JWT, sibling refresh and recovery passed\n',
);
