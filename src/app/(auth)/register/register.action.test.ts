import { beforeEach, expect, it, vi } from 'vitest';

import { legalVersions } from '@/modules/legal/acceptance';

import { registerAction } from './register.action';

const { after, dispatch, signUp } = vi.hoisted(() => ({
  after: vi.fn<(task: () => Promise<void>) => void>(),
  dispatch: vi.fn(),
  signUp: vi.fn(),
}));
const admin = {};
vi.mock('server-only', () => ({}));
vi.mock('next/server', () => ({ after }));
vi.mock('@/modules/auth/origin', () => ({
  getOrigin: () => 'http://localhost',
}));
vi.mock('@/modules/auth/logout-notice', () => ({ clearLogoutNotice: vi.fn() }));
vi.mock('@/lib/supabase/admin', () => ({
  createSupabaseAdminClient: () => admin,
}));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: async () => ({ auth: { signUp } }),
}));
vi.mock('@/modules/notifications/dispatch', () => ({
  dispatchEmail: dispatch,
}));

const input = {
  firstName: 'Fixture',
  email: 'fixture@example.test',
  password: 'Fixture123',
  confirmPassword: 'Fixture123',
};
const legal = {
  ...legalVersions,
  adult: true,
  accepted: true,
  authorized: true,
};

beforeEach(() => vi.resetAllMocks());

it.each([
  { error: { code: 'email_exists' }, data: null },
  { error: { code: 'user_already_exists' }, data: null },
  { error: null, data: { session: null, user: { identities: [] } } },
])('returns the same public result as a pending signup', async (existing) => {
  signUp.mockResolvedValueOnce({
    error: null,
    data: { session: null, user: { id: 'pending' } },
  });
  const pending = await registerAction(input, legal);
  signUp.mockResolvedValueOnce(existing);
  expect(await registerAction(input, legal)).toStrictEqual(pending);
  expect(after).not.toHaveBeenCalled();
});

it('schedules the welcome after returning the dashboard destination for a direct session', async () => {
  signUp.mockResolvedValue({
    error: null,
    data: {
      session: {},
      user: { id: 'email-user', email_confirmed_at: 'confirmed' },
    },
  });
  expect(await registerAction(input, legal)).toMatchObject({
    status: 'success',
    next: 'dashboard',
  });
  expect(after).toHaveBeenCalledOnce();
  expect(dispatch).not.toHaveBeenCalled();
  await after.mock.calls[0]?.[0]();
  expect(dispatch).toHaveBeenCalledExactlyOnceWith(admin, {
    deliveryKind: 'welcome_email',
    userId: 'email-user',
  });
});

it('leaves the welcome to the confirmation callback when there is no session', async () => {
  signUp.mockResolvedValue({
    error: null,
    data: { session: null, user: { id: 'email-user' } },
  });
  expect(await registerAction(input, legal)).toMatchObject({
    status: 'success',
    next: 'confirm-email',
  });
  expect(signUp).toHaveBeenCalledWith(
    expect.objectContaining({
      options: expect.objectContaining({
        emailRedirectTo: 'http://localhost/auth/callback?next=/dashboard',
      }),
    }),
  );
  expect(after).not.toHaveBeenCalled();
});

it('does not sign up or schedule a welcome without authorization', async () => {
  expect(
    await registerAction(input, { ...legal, authorized: false }),
  ).toMatchObject({ status: 'error' });
  expect(signUp).not.toHaveBeenCalled();
  expect(after).not.toHaveBeenCalled();
});
