import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createServerClient } from '@supabase/ssr';
import { AuthRetryableFetchError, createClient } from '@supabase/supabase-js';
import { NextRequest } from 'next/server';
import { expect, it, vi } from 'vitest';

import { RECOVERY_COOKIE_NAME } from '@/modules/auth/recovery-session';
import { legalVersions } from '@/modules/legal/acceptance';

import { GET } from './route';

const { serverClient } = vi.hoisted(() => ({ serverClient: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: serverClient,
}));
vi.mock('@/modules/auth/origin', () => ({
  getOrigin: () => 'http://127.0.0.1:3000',
}));
vi.mock('@/modules/auth/logout-notice', () => ({ clearLogoutNotice: vi.fn() }));
vi.mock('@/modules/emails/welcome.service', () => ({
  scheduleWelcomeEmail: vi.fn(),
}));

it.runIf(process.env.TEST_LOCAL_RECOVERY === '1')(
  'records the session and OTP outcome when claims verification fails after a real recovery exchange',
  async () => {
    const local = JSON.parse(
      execFileSync('supabase', ['status', '-o', 'json'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }),
    );
    expect(new URL(local.API_URL).hostname).toBe('127.0.0.1');
    const admin = createClient(local.API_URL, local.SECRET_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    }).auth.admin;
    const email = `recovery-claims-${randomUUID()}@example.test`;
    const { data, error } = await admin.createUser({
      email,
      email_confirm: true,
      password: randomUUID(),
      user_metadata: {
        legal: {
          ...legalVersions,
          adult: true,
          accepted: true,
          authorized: true,
        },
      },
    });
    if (error) throw error;
    try {
      const issued = await admin.generateLink({ type: 'recovery', email });
      if (issued.error) throw issued.error;
      const url = new URL(
        'http://127.0.0.1:3000/auth/callback?type=recovery&next=/reset-password',
      );
      url.searchParams.set('token_hash', issued.data.properties.hashed_token);

      // Each request gets a fresh SSR client; only SDK cookie writes survive.
      const jar = new Map<string, string>();
      const client = () =>
        createServerClient(local.API_URL, local.PUBLISHABLE_KEY, {
          cookies: {
            getAll: () => Array.from(jar, ([name, value]) => ({ name, value })),
            setAll: (items) => {
              for (const { name, value } of items) {
                if (value) jar.set(name, value);
                else jar.delete(name);
              }
            },
          },
        });
      const first = client();
      const claims = vi.spyOn(first.auth, 'getClaims').mockResolvedValueOnce({
        data: null,
        error: new AuthRetryableFetchError('local claims fixture', 503),
      });
      serverClient.mockReturnValueOnce(first);
      const response = await GET(new NextRequest(url));
      expect(claims).toHaveBeenCalledOnce();
      expect(response.headers.get('location')).toBe(
        'http://127.0.0.1:3000/forgot-password?error=callback',
      );
      expect(response.cookies.has(RECOVERY_COOKIE_NAME)).toBe(false);
      const nextRequest = client();
      expect((await nextRequest.auth.getUser()).data.user?.id).toBe(
        data.user.id,
      );

      const verify = vi.spyOn(nextRequest.auth, 'verifyOtp');
      serverClient.mockReturnValueOnce(nextRequest);
      const replay = await GET(new NextRequest(url));
      expect(verify).toHaveBeenCalledOnce();
      const secondExchange = await verify.mock.results[0]?.value;
      expect(secondExchange?.error?.code).toBe('otp_expired');
      expect(replay.cookies.has(RECOVERY_COOKIE_NAME)).toBe(false);
    } finally {
      const removed = await admin.deleteUser(data.user.id);
      expect(removed.error).toBeNull();
    }
  },
);
