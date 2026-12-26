import { NextRequest } from 'next/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { LOGOUT_NOTICE_COOKIE } from '@/modules/auth/logout-notice';
import { legalVersions } from '@/modules/legal/acceptance';

import { GET } from './route';

const { after, dispatch, prepare, signIn, verify } = vi.hoisted(() => ({
  after: vi.fn<(task: () => Promise<void>) => void>(),
  dispatch: vi.fn(),
  prepare: vi.fn(),
  signIn: vi.fn(),
  verify: vi.fn(),
}));
const admin = { rpc: prepare };
const cookieStore = new Map<string, string>();
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ cookies: async () => cookieStore }));
vi.mock('next/server', async (original) => ({
  ...(await original<typeof import('next/server')>()),
  after,
}));
vi.mock('@/modules/auth/origin', () => ({
  getOrigin: () => 'http://localhost',
}));
vi.mock('@/modules/auth/oauth/registration-state', () => ({
  registrationCookie: 'lv-google-registration',
  registrationPath: '/auth/google-registration',
  verifyRegistration: verify,
}));
vi.mock('@/lib/supabase/admin', () => ({
  createSupabaseAdminClient: () => admin,
}));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: async () => ({
    auth: { signInWithIdToken: signIn },
  }),
}));
vi.mock('@/modules/notifications/dispatch', () => ({
  dispatchEmail: dispatch,
}));

const request = () =>
  new NextRequest(
    'http://localhost/auth/google-registration?code=fixture&state=fixture',
  );

beforeEach(() => {
  vi.resetAllMocks();
  cookieStore.clear();
  cookieStore.set(LOGOUT_NOTICE_COOKIE, '1');
  cookieStore.set('sb-fixture-auth-token', 'session');
  verify.mockReturnValue('verifier');
  prepare.mockResolvedValue({ error: null });
  signIn.mockResolvedValue({
    error: null,
    data: {
      session: {},
      user: { id: 'google-user', email_confirmed_at: 'confirmed' },
    },
  });
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ access_token: 'access', id_token: 'id' }),
      )
      .mockResolvedValueOnce(
        Response.json({ sub: 'subject', email_verified: true }),
      ),
  );
});
afterEach(() => vi.unstubAllGlobals());

it('redirects before dispatching the confirmed Google welcome email', async () => {
  const response = await GET(request());
  expect(response.headers.get('location')).toBe('http://localhost/dashboard');
  expect(prepare).toHaveBeenCalledBefore(signIn);
  expect(prepare).toHaveBeenCalledExactlyOnceWith(
    'prepare_google_registration',
    {
      p_subject: 'subject',
      p_version: legalVersions.privacy,
    },
  );
  const tokenRequest = vi.mocked(fetch).mock.calls[0]?.[1]?.body;
  expect(tokenRequest).toBeInstanceOf(URLSearchParams);
  expect((tokenRequest as URLSearchParams).get('code_verifier')).toBe(
    'verifier',
  );
  expect(signIn).toHaveBeenCalledExactlyOnceWith({
    provider: 'google',
    token: 'id',
    access_token: 'access',
  });
  expect(cookieStore.has(LOGOUT_NOTICE_COOKIE)).toBe(false);
  expect(cookieStore.get('sb-fixture-auth-token')).toBe('session');
  expect(response.cookies.get('lv-google-registration')?.maxAge).toBe(0);
  expect(after).toHaveBeenCalledOnce();
  expect(dispatch).not.toHaveBeenCalled();
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    dispatch.mockRejectedValueOnce(new Error('fixture'));
    await expect(after.mock.calls[0]?.[0]()).resolves.toBeUndefined();
    expect(dispatch).toHaveBeenCalledExactlyOnceWith(admin, {
      deliveryKind: 'welcome_email',
      userId: 'google-user',
    });
    expect(log).toHaveBeenCalledOnce();
  } finally {
    log.mockRestore();
  }
});

it('does not dispatch after invalid registration state', async () => {
  verify.mockReturnValue(null);
  expect((await GET(request())).headers.get('location')).toBe(
    'http://localhost/login?error=callback',
  );
  expect(prepare).not.toHaveBeenCalled();
  expect(signIn).not.toHaveBeenCalled();
  expect(cookieStore.get(LOGOUT_NOTICE_COOKIE)).toBe('1');
  expect(after).not.toHaveBeenCalled();
});

it.each([null, new Error('fixture')])(
  'preserves the notice without an established session (error: %s)',
  async (error) => {
    signIn.mockResolvedValue({
      error,
      data: { session: null, user: null },
    });
    expect((await GET(request())).headers.get('location')).toBe(
      'http://localhost/login?error=callback',
    );
    expect(after).not.toHaveBeenCalled();
    expect(cookieStore.get(LOGOUT_NOTICE_COOKIE)).toBe('1');
  },
);

it('keeps the notice if legal admission fails before sign-in', async () => {
  prepare.mockResolvedValue({ error: new Error('admission denied') });
  expect((await GET(request())).headers.get('location')).toBe(
    'http://localhost/login?error=callback',
  );
  expect(signIn).not.toHaveBeenCalled();
  expect(cookieStore.get(LOGOUT_NOTICE_COOKIE)).toBe('1');
});
