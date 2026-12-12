import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DataAuthorizationError } from '@/lib/supabase/authorization-error';

import { getUnreadNotificationCount } from './queries';

const { readCount } = vi.hoisted(() => ({ readCount: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('../finance/maintenance', () => ({
  ensureFreshFinancialState: async () => 'succeeded',
}));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: async () => ({
    from: () => ({ select: () => ({ eq: readCount }) }),
  }),
}));

describe('notification count error propagation', () => {
  it('propagates the HTTP 401 from HEAD without an error code', async () => {
    const cause = { message: '' };
    readCount.mockResolvedValue({ count: null, status: 401, error: cause });
    await expect(getUnreadNotificationCount()).rejects.toMatchObject({
      name: 'DataAuthorizationError',
      reason: 'credential-rejected',
      cause,
    });
  });
  beforeEach(() => {
    readCount.mockReset();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('propagates an authorization error when the client supplies its code', async () => {
    const cause = { code: 'PT401', message: 'SESSION_INVALID' };
    readCount.mockResolvedValue({ count: null, error: cause });
    const error = await getUnreadNotificationCount().catch(
      (failure: unknown) => failure,
    );
    expect(error).toBeInstanceOf(DataAuthorizationError);
    expect((error as Error).cause).toBe(cause);
  });

  it.each([
    [403, '42501'],
    [500, '57014'],
    [500, 'XX000'],
  ])('degrades HTTP %i / %s to an unknown count', async (status, code) => {
    readCount.mockResolvedValue({
      count: null,
      error: { code, message: 'ordinary read failure' },
      status,
    });
    await expect(getUnreadNotificationCount()).resolves.toEqual({
      count: null,
      maintenanceStatus: 'succeeded',
    });
  });
});
