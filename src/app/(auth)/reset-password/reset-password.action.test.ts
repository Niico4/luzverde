import { AuthApiError, AuthSessionMissingError } from '@supabase/supabase-js';
import { beforeEach, expect, it, vi } from 'vitest';

import { AUTH_UNAVAILABLE_MESSAGE } from '@/modules/auth/identity';
import { createRecoverySession } from '@/modules/auth/recovery-session';

import { resetPasswordAction } from './reset-password.action';

const { get, remove, getClaims, updateUser } = vi.hoisted(() => ({
  get: vi.fn(),
  remove: vi.fn(),
  getClaims: vi.fn(),
  updateUser: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  cookies: async () => ({ get, delete: remove }),
}));
vi.mock('@/config/server-env', () => ({
  requireAuthRecoverySecret: () => 'fixture',
}));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: async () => ({ auth: { getClaims, updateUser } }),
}));
const input = { password: 'Fixture123', confirmPassword: 'Fixture123' };
beforeEach(() => {
  vi.resetAllMocks();
  get.mockReturnValue({ value: createRecoverySession('current') });
  getClaims.mockResolvedValue({
    data: { claims: { session_id: 'current' } },
    error: null,
  });
  updateUser.mockResolvedValue({ error: null });
});

it.each(['absent', 'ordinary', 'expired', 'different'])(
  'rejects %s recovery context',
  async (scenario) => {
    if (scenario === 'absent')
      getClaims.mockResolvedValue({ error: new AuthSessionMissingError() });
    if (scenario === 'ordinary') get.mockReturnValue(undefined);
    if (scenario === 'expired') {
      const clock = vi.spyOn(Date, 'now').mockReturnValue(0);
      get.mockReturnValue({ value: createRecoverySession('current') });
      clock.mockRestore();
    }
    if (scenario === 'different')
      get.mockReturnValue({ value: createRecoverySession('other') });
    expect(await resetPasswordAction(input)).toMatchObject({
      status: 'error',
      message: expect.stringContaining('ha expirado'),
    });
    expect(updateUser).not.toHaveBeenCalled();
  },
);

it.each(['transport', 'provider'])(
  'retains the context after a temporary %s failure and allows retry',
  async (failure) => {
    if (failure === 'transport')
      getClaims.mockRejectedValueOnce(new Error('network'));
    else
      getClaims.mockResolvedValueOnce({
        error: new AuthApiError('unavailable', 503, undefined),
      });
    expect(await resetPasswordAction(input)).toMatchObject({
      status: 'error',
      message: AUTH_UNAVAILABLE_MESSAGE,
    });
    expect(updateUser).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    expect(await resetPasswordAction(input)).toMatchObject({
      status: 'success',
    });
    expect(updateUser).toHaveBeenCalledExactlyOnceWith({
      password: input.password,
    });
    expect(remove).toHaveBeenCalledOnce();
  },
);
