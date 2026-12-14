import { createServerClient } from '@supabase/ssr';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { toUserMessage } from '@/lib/errors';

import { signOutAction } from '../actions';
import { clearLogoutNotice, setLogoutNotice } from '../logout-notice';

const { createClient, getSession, revalidatePath } = vi.hoisted(() => ({
  createClient: vi.fn(),
  getSession: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: createClient,
}));
vi.mock('@/config/public-env', () => ({
  getPublicEnv: () => ({ supabaseUrl: 'http://127.0.0.1:54321' }),
}));
vi.mock('next/cache', () => ({ revalidatePath }));
vi.mock('../logout-notice', () => ({
  clearLogoutNotice: vi.fn(),
  setLogoutNotice: vi.fn(),
}));

const logout = 'http://127.0.0.1:54321/auth/v1/logout?scope=local';

function sdk(run: (observe: typeof fetch) => Promise<unknown>) {
  createClient.mockImplementation(async (observe: typeof fetch) => ({
    auth: {
      getSession,
      signOut: vi.fn(async (options) => {
        expect(options).toEqual({ scope: 'local' });
        await run(observe);
        return { error: null };
      }),
    },
  }));
}

function http(status: number, url = logout, redirected = false) {
  const response = new Response(null, { status });
  Object.defineProperties(response, {
    url: { value: url },
    redirected: { value: redirected },
  });
  return vi.fn<typeof fetch>().mockResolvedValue(response);
}

describe('signOutAction', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getSession.mockResolvedValue({ data: { session: null }, error: null });
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('confirms only the observed HTTP 204 and invalidates the private layout', async () => {
    const fetch = http(204);
    vi.stubGlobal('fetch', fetch);
    sdk((observe) => observe(new Request(logout, { method: 'POST' })));
    await expect(signOutAction()).resolves.toEqual({
      local: 'absent',
      remote: 'confirmed',
    });
    expect(fetch).toHaveBeenCalledExactlyOnceWith(expect.any(Request), {
      redirect: 'error',
    });
    expect(revalidatePath).toHaveBeenCalledExactlyOnceWith('/', 'layout');
    expect(clearLogoutNotice).toHaveBeenCalledOnce();
    expect(setLogoutNotice).not.toHaveBeenCalled();
  });

  it('can reject after observing that the local session is already absent', async () => {
    vi.stubGlobal('fetch', http(204));
    sdk((observe) => observe(logout, { method: 'POST' }));
    revalidatePath.mockImplementationOnce(() => {
      throw new Error('Layout revalidation failed');
    });

    await expect(signOutAction()).rejects.toThrow('Layout revalidation failed');
    expect(getSession).toHaveBeenCalledOnce();
    expect(clearLogoutNotice).toHaveBeenCalledOnce();
  });

  it.each([401, 403, 404, 503])(
    'does not confirm HTTP %i even when the SDK returns success',
    async (status) => {
      vi.stubGlobal('fetch', http(status));
      sdk((observe) => observe(logout, { method: 'POST' }));
      await expect(signOutAction()).resolves.toEqual({
        local: 'absent',
        remote: 'unconfirmed',
      });
    },
  );

  it.each([
    ['GET', logout],
    ['POST', logout.replace('local', 'global')],
    ['POST', logout.replace('127.0.0.1', 'localhost')],
    ['POST', logout.replace('/logout', '/token')],
  ])(
    'does not confirm a 204 from an unrelated %s request',
    async (method, url) => {
      vi.stubGlobal('fetch', http(204, url));
      sdk((observe) => observe(url, { method }));
      await expect(signOutAction()).resolves.toEqual({
        local: 'absent',
        remote: 'unconfirmed',
      });
    },
  );

  it('does not confirm unexpected redirects or a different response URL', async () => {
    sdk((observe) => observe(logout, { method: 'POST' }));
    for (const fetch of [
      http(204, logout, true),
      http(204, logout.replace('local', 'global')),
    ]) {
      vi.stubGlobal('fetch', fetch);
      await expect(signOutAction()).resolves.toEqual({
        local: 'absent',
        remote: 'unconfirmed',
      });
    }
  });

  it('does not confirm if the SDK never sends the logout', async () => {
    sdk(async () => {});
    await expect(signOutAction()).resolves.toEqual({
      local: 'absent',
      remote: 'unconfirmed',
    });
  });

  it.each([
    [401, false],
    [403, false],
    [404, false],
    [503, false],
    [503, true],
  ])(
    'observes Auth HTTP %i with the real SSR SDK (refresh required: %s)',
    async (status, expired) => {
      vi.useFakeTimers();
      const stored = new Map([
        [
          'sb-127-auth-token',
          `base64-${Buffer.from(
            JSON.stringify({
              access_token: 'synthetic-access-token',
              refresh_token: 'synthetic-refresh-token',
              expires_at:
                Math.floor(Date.now() / 1000) + (expired ? -3600 : 3600),
            }),
          ).toString('base64url')}`,
        ],
      ]);
      const response = new Response(
        JSON.stringify({ message: 'controlled failure' }),
        {
          status,
          headers: { 'Content-Type': 'application/json' },
        },
      );
      const transport = vi
        .fn<typeof fetch>()
        .mockImplementation(async () => response.clone());
      vi.stubGlobal('fetch', transport);
      createClient.mockImplementation(async (observe: typeof fetch) =>
        createServerClient(
          'http://127.0.0.1:54321',
          'synthetic-publishable-key',
          {
            global: { fetch: observe },
            cookies: {
              getAll: () =>
                [...stored].map(([name, value]) => ({ name, value })),
              setAll: (changes) => {
                for (const { name, value, options } of changes) {
                  if (options.maxAge === 0) stored.delete(name);
                  else stored.set(name, value);
                }
              },
            },
          },
        ),
      );
      const result = signOutAction();
      await vi.runAllTimersAsync();
      await expect(result).resolves.toEqual({
        local: 'absent',
        remote: 'unconfirmed',
      });
      expect(stored.size).toBe(0);
      if (expired) {
        expect(transport.mock.calls.length).toBeGreaterThan(0);
        expect(
          transport.mock.calls.every(([url]) =>
            String(url).endsWith('/auth/v1/token?grant_type=refresh_token'),
          ),
        ).toBe(true);
      } else {
        expect(transport).toHaveBeenCalledExactlyOnceWith(
          logout,
          expect.objectContaining({ method: 'POST', redirect: 'error' }),
        );
      }
    },
  );

  it.each([
    logout,
    logout.replace('/logout?scope=local', '/token?grant_type=refresh_token'),
  ])('does not confirm a transport failure on %s', async (url) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('private diagnostic')),
    );
    sdk((observe) => observe(url, { method: 'POST' }));
    await expect(signOutAction()).resolves.toEqual({
      local: 'absent',
      remote: 'unconfirmed',
    });
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(
      'private diagnostic',
    );
  });

  it.each(['present', 'read error', 'read exception'])(
    'keeps local state separate on %s',
    async (state) => {
      vi.stubGlobal('fetch', http(204));
      sdk((observe) => observe(logout, { method: 'POST' }));
      if (state === 'read exception') getSession.mockRejectedValue(new Error());
      else
        getSession.mockResolvedValue({
          data: { session: state === 'present' ? {} : null },
          error: state === 'read error' ? { status: 503 } : null,
        });
      await expect(signOutAction()).resolves.toEqual({
        local: state === 'present' ? 'present' : 'unknown',
        remote: 'confirmed',
      });
      expect(revalidatePath).not.toHaveBeenCalled();
    },
  );
});

describe('toUserMessage', () => {
  it.each(['AUTH_REQUIRED', 'SESSION_INVALID'])('recognizes %s', (message) => {
    expect(toUserMessage({ message })).toBe(
      'Tu sesión ya no es válida. Vuelve a iniciar sesión.',
    );
  });
  it('keeps financial and unknown errors distinct from session failures', () => {
    expect(toUserMessage({ message: 'INVALID_AMOUNT' })).toBe(
      'Ingresa un monto mayor a $0.',
    );
    expect(toUserMessage({ message: 'statement timeout' })).toBe(
      'No pudimos completar la acción. Inténtalo nuevamente.',
    );
  });
});
