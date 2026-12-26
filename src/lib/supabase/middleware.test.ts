import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { updateSession } from './middleware';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/config/public-env', () => ({
  getPublicEnv: () => ({
    supabaseUrl: 'http://localhost',
    supabasePublishableKey: 'fixture',
  }),
}));
vi.mock('@supabase/ssr', () => ({
  createServerClient: (
    _url: string,
    _key: string,
    {
      cookies,
    }: {
      cookies: {
        setAll: (
          items: { name: string; value: string }[],
          headers: Record<string, string>,
        ) => void;
      };
    },
  ) => ({
    auth: {
      getUser: async () => {
        cookies.setAll([{ name: 'session-fixture', value: 'rotated' }], {
          Pragma: 'no-cache',
        });
        return { data: { user: { id: 'verified' } }, error: null };
      },
    },
    rpc,
  }),
}));

describe.each(['/dashboard', '/api/agenda'])(
  'private acceptance gate: %s',
  (path) => {
    beforeEach(() => vi.resetAllMocks());

    async function responseFromGate() {
      const response = await updateSession(
        new NextRequest(`http://localhost${path}`),
      );
      expect(rpc).toHaveBeenCalledExactlyOnceWith('has_current_acceptance');
      expect(response.cookies.get('session-fixture')?.value).toBe('rotated');
      expect(response.headers.get('pragma')).toBe('no-cache');
      expect(response.headers.get('cache-control')).toBe('private, no-store');
      expect(response.headers.has('x-middleware-next')).toBe(false);
      return response;
    }

    it('denies a rejected data session without sending a verified Auth identity back to login', async () => {
      rpc.mockResolvedValue({
        data: null,
        error: { code: 'PT401', message: 'SESSION_INVALID' },
      });
      const response = await responseFromGate();
      expect(response.status).toBe(401);
      expect(response.headers.has('location')).toBe(false);
      if (path.startsWith('/api/'))
        expect(await response.json()).toMatchObject({
          code: 'DATA_AUTHORIZATION_REJECTED',
        });
    });

    it.each([
      { data: null, error: { code: 'PT401', message: 'OTHER' } },
      { data: null, error: { code: '57014', message: 'timeout' } },
      { data: null, error: null },
    ])('returns 503 for an inconclusive RPC result (%j)', async (result) => {
      rpc.mockResolvedValue(result);
      const response = await responseFromGate();
      expect(response.status).toBe(503);
      expect(response.headers.has('location')).toBe(false);
      if (path.startsWith('/api/'))
        expect(await response.json()).not.toHaveProperty('code');
    });

    it('preserves the unavailable response if the transport throws', async () => {
      rpc.mockRejectedValue(new TypeError('network unavailable'));
      expect((await responseFromGate()).status).toBe(503);
    });

    it('requests consent only for an explicit negative acceptance result', async () => {
      rpc.mockResolvedValue({ data: false, error: null });
      const response = await responseFromGate();
      if (path.startsWith('/api/')) {
        expect(response.status).toBe(403);
        expect(await response.json()).toEqual({
          code: 'LEGAL_ACCEPTANCE_REQUIRED',
        });
      } else {
        expect(response.status).toBe(303);
        expect(response.headers.get('location')).toBe(
          'http://localhost/accept',
        );
      }
    });
  },
);
