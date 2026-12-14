import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { dispatchFeedback } from '@/modules/feedback/dispatch';

import { POST } from './route';

vi.mock('server-only', () => ({}));
vi.mock('@/modules/feedback/dispatch', () => ({ dispatchFeedback: vi.fn() }));
vi.mock('@/lib/supabase/admin', () => ({ createSupabaseAdminClient: vi.fn() }));

const secret = 'local-fixture-cron-secret';
const request = (token = secret) =>
  new Request('http://localhost/api/cron/feedback', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` },
  });

beforeEach(() => {
  vi.stubEnv('CRON_SECRET', secret);
  vi.stubEnv('LINEAR_FEEDBACK_ENABLED', 'false');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

it('rejects a wrong token even when disabled', async () => {
  expect((await POST(request(`${secret}x`))).status).toBe(401);
  expect(dispatchFeedback).not.toHaveBeenCalled();
});

it('returns disabled before reading integration configuration', async () => {
  const response = await POST(request());
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ status: 'disabled' });
  expect(dispatchFeedback).not.toHaveBeenCalled();
});

it('rejects incomplete configuration before claiming reports', async () => {
  vi.stubEnv('LINEAR_FEEDBACK_ENABLED', 'true');
  vi.stubEnv('SUPABASE_SECRET_KEY', 'sb_secret_fixture');
  vi.stubEnv('LINEAR_API_KEY', '');
  expect((await POST(request())).status).toBe(503);
  expect(dispatchFeedback).not.toHaveBeenCalled();
});
