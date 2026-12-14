import { beforeEach, expect, it, vi } from 'vitest';

import { GET, POST } from './route';

const {
  getCronSecret,
  getSupabaseSecretKey,
  createSupabaseAdminClient,
  rpc,
  dispatchEmail,
} = vi.hoisted(() => ({
  getCronSecret: vi.fn(),
  getSupabaseSecretKey: vi.fn(),
  createSupabaseAdminClient: vi.fn(),
  rpc: vi.fn(),
  dispatchEmail: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/config/server-env', () => ({ getCronSecret, getSupabaseSecretKey }));
vi.mock('@/lib/supabase/admin', () => ({ createSupabaseAdminClient }));
vi.mock('@/modules/notifications/dispatch', () => ({ dispatchEmail }));

const secret = 'fixture-cron-secret';
const bearer = { authorization: `Bearer ${secret}` };
const run = {
  run_id: '2162069e-bfad-4afd-aeb6-c7c086680d2d',
  date: '2026-12-12',
};
const legacySuccess = {
  date: run.date,
  installments_overdue: 0,
  accounts_overdue: 0,
  incomes_generated: 4,
  notifications_created: 0,
};
const success = { ...legacySuccess, ...run, status: 'success' };
const failure = { ...run, status: 'failed', code: 'MAINTENANCE_FAILED' };
const unavailable = {
  ok: false,
  maintenance: {
    code: 'MAINTENANCE_UNAVAILABLE',
    error: 'No se pudo confirmar el mantenimiento.',
  },
};

beforeEach(() => {
  vi.resetAllMocks();
  getCronSecret.mockReturnValue(secret);
  getSupabaseSecretKey.mockReturnValue('fixture-server-key');
  createSupabaseAdminClient.mockReturnValue({ rpc });
});

it.each([
  ['GET', GET, bearer],
  ['POST', POST, { 'x-cron-secret': secret }],
] as const)(
  'runs only maintenance on authorized %s',
  async (method, handler, headers) => {
    rpc.mockResolvedValue({ data: success, error: null });

    const response = await handler(
      new Request('http://localhost/api/cron/daily', { method, headers }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, maintenance: success });
    expect(rpc).toHaveBeenCalledExactlyOnceWith('run_daily_maintenance');
    expect(dispatchEmail).not.toHaveBeenCalled();
  },
);

it.each([
  ['missing credential', secret, 'fixture-server-key', {}, 401],
  [
    'wrong credential',
    secret,
    'fixture-server-key',
    { authorization: 'Bearer wrong' },
    401,
  ],
  ['missing cron configuration', null, 'fixture-server-key', bearer, 503],
  ['missing server key', secret, null, bearer, 503],
] as const)(
  'does not start work with %s',
  async (_scenario, configuredSecret, key, headers, status) => {
    getCronSecret.mockReturnValue(configuredSecret);
    getSupabaseSecretKey.mockReturnValue(key);

    const response = await GET(
      new Request('http://localhost/api/cron/daily', { headers }),
    );

    expect(response.status).toBe(status);
    expect(createSupabaseAdminClient).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
    expect(dispatchEmail).not.toHaveBeenCalled();
  },
);

it('returns 503 for a recorded functional failure despite RPC transport success', async () => {
  rpc.mockResolvedValue({ data: failure, error: null });
  const response = await POST(
    new Request('http://localhost/api/cron/daily', {
      method: 'POST',
      headers: bearer,
    }),
  );

  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({
    ok: false,
    maintenance: {
      ...failure,
      error: 'No se pudo completar el mantenimiento.',
    },
  });
  expect(dispatchEmail).not.toHaveBeenCalled();
});

it.each([
  ['missing', null],
  ['old success shape', legacySuccess],
  ['unknown status', { ...success, status: 'running' }],
  ['invalid identifier', { ...success, run_id: 'invalid' }],
  ['invalid counter', { ...success, incomes_generated: -1 }],
  ['partial counters on failure', { ...failure, incomes_generated: 4 }],
])('fails closed when the result is %s', async (_scenario, data) => {
  rpc.mockResolvedValue({ data, error: null });
  const response = await GET(
    new Request('http://localhost/api/cron/daily', { headers: bearer }),
  );

  expect(response.status).toBe(503);
  expect(await response.json()).toEqual(unavailable);
  expect(dispatchEmail).not.toHaveBeenCalled();
});

it('sanitizes RPC errors even if a payload is present', async () => {
  rpc.mockResolvedValue({
    data: success,
    error: { message: 'Internal database diagnostic' },
  });

  const response = await GET(
    new Request('http://localhost/api/cron/daily', { headers: bearer }),
  );

  expect(response.status).toBe(503);
  expect(await response.json()).toEqual(unavailable);
  expect(dispatchEmail).not.toHaveBeenCalled();
});

it('returns unavailable on transport rejection', async () => {
  rpc.mockRejectedValue(new Error('Internal transport diagnostic'));
  const response = await GET(
    new Request('http://localhost/api/cron/daily', { headers: bearer }),
  );

  expect(response.status).toBe(503);
  expect(await response.json()).toEqual(unavailable);
  expect(dispatchEmail).not.toHaveBeenCalled();
});
