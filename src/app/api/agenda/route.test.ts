import {
  AuthRetryableFetchError,
  AuthSessionMissingError,
} from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DataAuthorizationError } from '@/lib/supabase/authorization-error';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getAgendaWeek } from '@/modules/finance/queries';

import { GET } from './route';

const { getUser, from } = vi.hoisted(() => ({
  getUser: vi.fn(),
  from: vi.fn(),
}));

vi.mock('@/modules/finance/queries', () => ({ getAgendaWeek: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(),
}));

const verifiedIdentity = {
  data: { user: { id: 'verified' } },
  error: null,
};
const unauthenticatedIdentity = {
  data: { user: null },
  error: new AuthSessionMissingError(),
};

function mockClient() {
  vi.mocked(createSupabaseServerClient).mockResolvedValue({
    auth: { getUser },
    from,
  } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
}

function request(week = '2026-12-07') {
  return new Request(`http://localhost/api/agenda?week=${week}`);
}

describe('agenda initial identity verification', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockClient();
  });

  it.each([
    [
      'a missing session',
      unauthenticatedIdentity,
      401,
      'SESSION_INVALID',
      'Sesión no válida.',
    ],
    [
      'an unavailable Auth service',
      {
        data: { user: null },
        error: new AuthRetryableFetchError('fixture', 503),
      },
      503,
      undefined,
      'No pudimos verificar tu sesión. Inténtalo de nuevo en unos instantes.',
    ],
  ] as const)(
    'does not read profile or financial data when verification yields %s',
    async (_label, identity, status, code, error) => {
      getUser.mockResolvedValue(identity);

      const response = await GET(request());

      expect(response.status).toBe(status);
      expect(response.headers.get('Cache-Control')).toBe('private, no-store');
      expect(await response.json()).toEqual({
        error,
        ...(code ? { code } : {}),
      });
      expect(createSupabaseServerClient).toHaveBeenCalledOnce();
      expect(getUser).toHaveBeenCalledOnce();
      expect(from).not.toHaveBeenCalled();
      expect(getAgendaWeek).not.toHaveBeenCalled();
    },
  );

  it('answers 500 without reading profile or financial data if client creation fails', async () => {
    vi.mocked(createSupabaseServerClient).mockRejectedValueOnce(
      new Error('unexpected configuration failure'),
    );

    const response = await GET(request());

    expect(response.status).toBe(500);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await response.json()).toEqual({
      error: 'No se pudo cargar la agenda.',
    });
    expect(from).not.toHaveBeenCalled();
    expect(getAgendaWeek).not.toHaveBeenCalled();
  });

  it('returns the weekly read after verifying identity without loading the profile', async () => {
    getUser.mockResolvedValue(verifiedIdentity);
    vi.mocked(getAgendaWeek).mockResolvedValue({
      week: { monday: '2026-12-07', byDate: {} },
      maintenanceStatus: 'succeeded',
    });

    const response = await GET(request());

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await response.json()).toEqual({
      week: { monday: '2026-12-07', byDate: {} },
      maintenanceStatus: 'succeeded',
    });
    expect(createSupabaseServerClient).toHaveBeenCalledOnce();
    expect(getUser).toHaveBeenCalledOnce();
    expect(from).not.toHaveBeenCalled();
    expect(getAgendaWeek).toHaveBeenCalledExactlyOnceWith('2026-12-07');
  });

  it('validates an invalid week after identity verification without profile or financial reads', async () => {
    getUser.mockResolvedValue(verifiedIdentity);

    const response = await GET(request('2026-12-08'));

    expect(response.status).toBe(400);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await response.json()).toEqual({ error: 'Semana no válida.' });
    expect(createSupabaseServerClient).toHaveBeenCalledOnce();
    expect(getUser).toHaveBeenCalledOnce();
    expect(from).not.toHaveBeenCalled();
    expect(getAgendaWeek).not.toHaveBeenCalled();
  });

  it('rejects an invalid session before validating the week', async () => {
    getUser.mockResolvedValue(unauthenticatedIdentity);

    const response = await GET(request('2026-12-08'));

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      code: 'SESSION_INVALID',
      error: 'Sesión no válida.',
    });
    expect(from).not.toHaveBeenCalled();
    expect(getAgendaWeek).not.toHaveBeenCalled();
  });

  it('answers 403 without rechecking identity when data requires consent', async () => {
    getUser.mockResolvedValue(verifiedIdentity);
    vi.mocked(getAgendaWeek).mockRejectedValue(
      new DataAuthorizationError('legal-acceptance-required', {
        code: 'PT403',
        message: 'LEGAL_ACCEPTANCE_REQUIRED',
      }),
    );

    const response = await GET(request());

    expect(response.status).toBe(403);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await response.json()).toEqual({
      code: 'LEGAL_ACCEPTANCE_REQUIRED',
    });
    expect(createSupabaseServerClient).toHaveBeenCalledOnce();
    expect(getUser).toHaveBeenCalledOnce();
    expect(from).not.toHaveBeenCalled();
    expect(getAgendaWeek).toHaveBeenCalledOnce();
  });

  it('answers 401 after rechecking identity when Data API rejects authorization', async () => {
    getUser.mockResolvedValue(verifiedIdentity);
    vi.mocked(getAgendaWeek).mockRejectedValue(
      new DataAuthorizationError('session-invalid', { code: 'PT401' }),
    );

    const response = await GET(request());

    expect(response.status).toBe(401);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await response.json()).toEqual({
      code: 'DATA_AUTHORIZATION_REJECTED',
      error: 'No se pudo autorizar el acceso a los datos.',
    });
    expect(createSupabaseServerClient).toHaveBeenCalledTimes(2);
    expect(getUser).toHaveBeenCalledTimes(2);
    expect(from).not.toHaveBeenCalled();
  });

  it.each([
    [unauthenticatedIdentity, 'SESSION_INVALID'],
    [verifiedIdentity, 'DATA_AUTHORIZATION_REJECTED'],
    [
      { data: { user: null }, error: new Error('temporary failure') },
      'DATA_AUTHORIZATION_REJECTED',
    ],
  ])(
    'rechecks identity independently after rejection (%#)',
    async (identity, code) => {
      getUser
        .mockResolvedValueOnce(verifiedIdentity)
        .mockResolvedValueOnce(identity);
      vi.mocked(getAgendaWeek).mockRejectedValue(
        new DataAuthorizationError('session-invalid', {}),
      );

      const result = await GET(request());

      expect(result.status).toBe(401);
      expect(await result.json()).toMatchObject({ code });
      expect(createSupabaseServerClient).toHaveBeenCalledTimes(2);
      expect(getUser).toHaveBeenCalledTimes(2);
      expect(from).not.toHaveBeenCalled();
      expect(getAgendaWeek).toHaveBeenCalledOnce();
    },
  );
});
