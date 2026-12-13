import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DataAuthorizationError } from '@/lib/supabase/authorization-error';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { AuthUnavailableError } from '@/modules/auth/identity';
import { getSessionUser } from '@/modules/auth/session';
import { getAgendaWeek } from '@/modules/finance/queries';

import { GET } from './route';

vi.mock('@/modules/auth/session', () => ({ getSessionUser: vi.fn() }));
vi.mock('@/modules/finance/queries', () => ({ getAgendaWeek: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(),
}));

describe('agenda initial identity verification', () => {
  beforeEach(() => vi.resetAllMocks());

  it.each([
    [null, 401],
    [new AuthUnavailableError(), 503],
    [new Error('unexpected read failure'), 500],
  ] as const)(
    'does not read financial data when verification yields %s',
    async (result, status) => {
      if (result) vi.mocked(getSessionUser).mockRejectedValue(result);
      else vi.mocked(getSessionUser).mockResolvedValue(null);

      const response = await GET(
        new Request('http://localhost/api/agenda?week=2026-12-07'),
      );
      expect(response.status).toBe(status);
      expect(response.headers.get('Cache-Control')).toBe('private, no-store');
      expect(await response.json()).toEqual({
        error: expect.any(String),
        ...(status === 401 ? { code: 'SESSION_INVALID' } : {}),
      });
      expect(getAgendaWeek).not.toHaveBeenCalled();
      expect(createSupabaseServerClient).not.toHaveBeenCalled();
    },
  );

  it.each([true, false])(
    'answers 401 if Data API rejects authorization (during profile: %s)',
    async (duringProfile) => {
      const failure = new DataAuthorizationError('session-invalid', {
        code: 'PT401',
      });
      if (duringProfile) vi.mocked(getSessionUser).mockRejectedValue(failure);
      else {
        vi.mocked(getSessionUser).mockResolvedValue({
          id: 'verified',
          email: '',
          firstName: '',
          lastName: '',
          fullName: '',
          providers: [],
          avatarUrl: null,
        });
        vi.mocked(getAgendaWeek).mockRejectedValue(failure);
      }

      const response = await GET(
        new Request('http://localhost/api/agenda?week=2026-12-07'),
      );
      expect(response.status).toBe(401);
      expect(response.headers.get('Cache-Control')).toBe('private, no-store');
      expect(await response.json()).toEqual({
        code: 'DATA_AUTHORIZATION_REJECTED',
        error: 'No se pudo autorizar el acceso a los datos.',
      });
      expect(createSupabaseServerClient).toHaveBeenCalledOnce();
    },
  );

  it('does not recheck identity when the weekly read succeeds', async () => {
    const user = {
      id: 'verified',
      email: '',
      firstName: '',
      lastName: '',
      fullName: '',
      providers: [],
      avatarUrl: null,
    };
    vi.mocked(getSessionUser).mockResolvedValue(user);
    vi.mocked(getAgendaWeek).mockResolvedValue({
      week: { monday: '2026-12-07', byDate: {} },
      maintenanceStatus: 'succeeded',
    });
    const result = await GET(
      new Request('http://localhost/api/agenda?week=2026-12-07'),
    );
    expect(result.status).toBe(200);
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
  });

  it.each([
    [{ data: { user: null }, error: null }, 'SESSION_INVALID'],
    [
      { data: { user: { id: 'verified' } }, error: null },
      'DATA_AUTHORIZATION_REJECTED',
    ],
    [
      { data: { user: null }, error: new Error('temporary failure') },
      'DATA_AUTHORIZATION_REJECTED',
    ],
  ])(
    'rechecks identity outside the memoized profile after rejection',
    async (identity, code) => {
      const getUser = vi.fn().mockResolvedValue(identity);
      vi.mocked(createSupabaseServerClient).mockResolvedValue({
        auth: { getUser },
      } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
      vi.mocked(getSessionUser).mockRejectedValue(
        new DataAuthorizationError('session-invalid', {}),
      );
      const result = await GET(
        new Request('http://localhost/api/agenda?week=2026-12-07'),
      );
      expect(result.status).toBe(401);
      expect(await result.json()).toMatchObject({ code });
      expect(getSessionUser).toHaveBeenCalledOnce();
      expect(getUser).toHaveBeenCalledOnce();
    },
  );
});
