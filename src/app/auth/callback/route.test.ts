import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from './route';

const { exchange, clear, verifyOtp, getClaims } = vi.hoisted(() => ({
  exchange: vi.fn(),
  clear: vi.fn(),
  verifyOtp: vi.fn(),
  getClaims: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/modules/auth/origin', () => ({
  getOrigin: () => 'http://localhost',
}));
vi.mock('@/modules/auth/logout-notice', () => ({ clearLogoutNotice: clear }));
vi.mock('@/modules/emails/welcome.service', () => ({
  scheduleWelcomeEmail: vi.fn(),
}));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: async () => ({
    auth: { exchangeCodeForSession: exchange, verifyOtp, getClaims },
  }),
}));

describe('OAuth callback logout notice', () => {
  beforeEach(() => vi.resetAllMocks());

  it('clears the notice after exchanging a Google authorization code for a session', async () => {
    exchange.mockResolvedValue({
      error: null,
      data: { session: {}, user: { app_metadata: { provider: 'google' } } },
    });
    const response = await GET(
      new NextRequest('http://localhost/auth/callback?code=google-fixture'),
    );
    expect(exchange).toHaveBeenCalledExactlyOnceWith('google-fixture');
    expect(clear).toHaveBeenCalledOnce();
    expect(response.headers.get('location')).toBe('http://localhost/dashboard');
  });

  it('preserves the notice if OAuth did not create a session', async () => {
    exchange.mockResolvedValue({
      error: null,
      data: { session: null, user: null },
    });
    await GET(
      new NextRequest('http://localhost/auth/callback?code=google-fixture'),
    );
    expect(clear).not.toHaveBeenCalled();
  });
});

it('does not issue a recovery marker if claims cannot be verified after the OTP exchange', async () => {
  verifyOtp.mockResolvedValue({
    data: { session: { access_token: 'fixture' } },
    error: null,
  });
  getClaims.mockResolvedValue({ data: null, error: { status: 503 } });
  const response = await GET(
    new NextRequest(
      'http://localhost/auth/callback?type=recovery&token_hash=fixture',
    ),
  );
  expect(verifyOtp).toHaveBeenCalledExactlyOnceWith({
    type: 'recovery',
    token_hash: 'fixture',
  });
  expect(getClaims).toHaveBeenCalledExactlyOnceWith('fixture');
  expect(response.headers.get('location')).toBe(
    'http://localhost/forgot-password?error=callback',
  );
  expect(response.cookies.has('luzverde-recovery')).toBe(false);
});
