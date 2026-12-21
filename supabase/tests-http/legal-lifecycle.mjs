// Local-only integration test. Run with a disposable CLI workdir and DB container.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const [workdir, container] = process.argv.slice(2);
assert.ok(workdir && /^supabase_db_[a-z0-9_-]+$/.test(container));
const status = JSON.parse(
  execFileSync('supabase', ['--workdir', workdir, 'status', '-o', 'json'], {
    stdio: ['ignore', 'pipe', 'ignore'],
  }),
);
assert.equal(new URL(status.API_URL).hostname, '127.0.0.1');
const client = (key) =>
  createClient(status.API_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
const sql = (statement, args = []) =>
  execFileSync(
    'docker',
    [
      'exec',
      '-i',
      container,
      'psql',
      '-XqAt',
      '-U',
      'postgres',
      '-d',
      'postgres',
      '-v',
      'ON_ERROR_STOP=1',
      ...args,
    ],
    { input: statement, encoding: 'utf8' },
  ).trim();
const admin = client(status.SERVICE_ROLE_KEY),
  user = client(status.ANON_KEY);
const email = `legal-${randomUUID()}@example.test`,
  password = randomUUID();
const credentials = { email, password };
const legal = {
  terms: '1',
  privacy: '1',
  adult: true,
  accepted: true,
  authorized: true,
};
assert.ok(
  (await user.auth.signUp(credentials)).error,
  'direct signup without consent rejected',
);
const created = await admin.auth.admin.createUser({
  ...credentials,
  email_confirm: true,
  user_metadata: { legal },
});
assert.ifError(created.error);
const uid = created.data.user.id;
const args = ['-v', `uid=${uid}`];
assert.equal(
  sql("select count(*) from auth.users where id=:'uid';", args),
  '1',
  'same DB as API',
);
sql(
  "delete from luzverde_private.legal_acceptances where user_id=:'uid';",
  args,
);
const login = await user.auth.signInWithPassword(credentials);
assert.ifError(login.error);
assert.equal((await user.rpc('has_current_acceptance')).data, false);
assert.equal((await user.rpc('get_finance_snapshot')).status, 403);
assert.equal((await user.rpc('get_obligations_snapshot')).status, 403);
assert.ok(
  (await client(status.ANON_KEY).rpc('get_obligations_snapshot')).error,
);
const acceptance = {
  p_terms: '1',
  p_privacy: '1',
  p_adult: true,
  p_accepted: true,
  p_authorized: true,
};
assert.ok(
  (
    await user.rpc('accept_current_documents', {
      ...acceptance,
      p_privacy: '0',
    })
  ).error,
);
assert.ifError((await user.rpc('accept_current_documents', acceptance)).error);
assert.ifError((await user.rpc('get_finance_snapshot')).error);
assert.ifError((await user.rpc('get_obligations_snapshot')).error);
const account = await user.rpc('create_simple_account', {
  p_description: null,
  p_counterparty_name: null,
  p_category_id: null,
  p_title: 'Baja local',
  p_type: 'ACCOUNT_PAYABLE',
  p_amount: 100,
  p_due_date: '2027-01-15',
  p_request_id: randomUUID(),
});
assert.ifError(account.error);
assert.ifError(
  (
    await user.rpc('pay_simple_account', {
      p_account_id: account.data,
      p_amount: 25,
      p_idempotency_key: randomUUID(),
    })
  ).error,
);
const eraser = readFileSync(
  new URL('../../scripts/admin/erase-account.sql', import.meta.url),
  'utf8',
);
const otherCount = sql(
  "select count(*) from auth.users where id<>:'uid';",
  args,
);
sql(eraser, ['-v', `user_id=${uid}`, '-v', `verified_email=${email}`]);
for (const [table, column] of [
  ['auth.users', 'id'],
  ['auth.sessions', 'user_id'],
  ['public.payments', 'user_id'],
  ['public.financial_events', 'user_id'],
  ['public.notification_deliveries', 'user_id'],
  ['luzverde_private.legal_acceptances', 'user_id'],
])
  assert.equal(
    sql(`select count(*) from ${table} where ${column}=:'uid';`, args),
    '0',
    table,
  );
assert.equal(
  sql("select count(*) from auth.users where id<>:'uid';", args),
  otherCount,
);
assert.equal((await user.rpc('get_finance_snapshot')).status, 401);
assert.equal((await user.rpc('get_obligations_snapshot')).status, 401);
assert.ok((await user.auth.refreshSession()).error);
