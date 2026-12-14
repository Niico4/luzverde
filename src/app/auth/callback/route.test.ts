import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from './route';

const { exchange, clear } = vi.hoisted(() => ({
  exchange: vi.fn(),
  clear: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/modules/auth/origin', () => ({
  getOrigin: () => 'http://localhost',
}));
vi.mock('@/modules/auth/logout-notice', () => ({ clearLogoutNotice: clear }));
vi.mock('@/modules/emails/welcome.service', () => ({
  dispatchWelcomeEmail: vi.fn(),
}));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: async () => ({
    auth: { exchangeCodeForSession: exchange },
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
