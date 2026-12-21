import {
  AuthRetryableFetchError,
  AuthSessionMissingError,
} from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DataAuthorizationError } from '@/lib/supabase/authorization-error';

import { AuthUnavailableError } from '../identity';
import { getSessionUser, requireUser } from '../session';

const { from, getUser, redirect } = vi.hoisted(() => ({
  from: vi.fn(),
  getUser: vi.fn(),
  redirect: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('next/navigation', () => ({ redirect }));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: async () => ({ auth: { getUser }, from }),
}));

describe('session identity and profile', () => {
  beforeEach(() => vi.resetAllMocks());

  it('redirects a missing session without reading the profile', async () => {
    getUser.mockResolvedValue({
      data: { user: null },
      error: new AuthSessionMissingError(),
    });
    redirect.mockImplementation(() => {
      throw new Error('redirect fixture');
    });
    await expect(getSessionUser()).resolves.toBeNull();
    await expect(requireUser()).rejects.toThrow('redirect fixture');
    expect(redirect).toHaveBeenCalledExactlyOnceWith('/login');
    expect(from).not.toHaveBeenCalled();
  });

  it('propagates an outage without redirecting or reading the profile', async () => {
    getUser.mockResolvedValue({
      data: { user: null },
      error: new AuthRetryableFetchError('fixture', 503),
    });
    await expect(requireUser()).rejects.toBeInstanceOf(AuthUnavailableError);
    expect(redirect).not.toHaveBeenCalled();
    expect(from).not.toHaveBeenCalled();
  });

  it('keeps a verified identity when the subsequent profile lookup fails', async () => {
    getUser.mockResolvedValue({
      data: {
        user: {
          id: 'verified',
          email: 'fixture@example.test',
          user_metadata: { first_name: 'Fixture' },
        },
      },
      error: null,
    });
    const eq = vi.fn().mockReturnValue({
      maybeSingle: async () => ({ data: null, error: { code: 'fixture' } }),
    });
    from.mockReturnValue({ select: () => ({ eq }) });
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await expect(getSessionUser()).resolves.toMatchObject({
        id: 'verified',
        firstName: 'Fixture',
      });
      expect(from).toHaveBeenCalledExactlyOnceWith('users');
      expect(eq).toHaveBeenCalledExactlyOnceWith('id', 'verified');
    } finally {
      log.mockRestore();
    }
  });

  it('propagates pending consent to API callers and sends private navigation to /accept', async () => {
    const cause = { code: 'PT403', message: 'LEGAL_ACCEPTANCE_REQUIRED' };
    getUser.mockResolvedValue({
      data: { user: { id: 'verified' } },
      error: null,
    });
    from.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: null, error: cause, status: 403 }),
        }),
      }),
    });
    await expect(getSessionUser()).rejects.toMatchObject({
      name: 'DataAuthorizationError',
      reason: 'legal-acceptance-required',
      cause,
    });
    redirect.mockImplementation(() => {
      throw new Error('redirect fixture');
    });
    await expect(requireUser()).rejects.toThrow('redirect fixture');
    expect(redirect).toHaveBeenCalledExactlyOnceWith('/accept');
  });
});
it('does not build a fallback profile after Data API rejects the credential', async () => {
  const cause = { code: 'PT401', message: 'SESSION_INVALID' };
  getUser.mockResolvedValue({
    data: { user: { id: 'verified' } },
    error: null,
  });
  from.mockReturnValue({
    select: () => ({
      eq: () => ({
        maybeSingle: async () => ({ data: null, error: cause }),
      }),
    }),
  });
  const error = await getSessionUser().catch((failure: unknown) => failure);
  expect(error).toBeInstanceOf(DataAuthorizationError);
  expect((error as Error).cause).toBe(cause);
  expect(redirect).not.toHaveBeenCalled();
});
