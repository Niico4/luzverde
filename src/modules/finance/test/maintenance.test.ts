import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DataAuthorizationError } from '@/lib/supabase/authorization-error';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { ensureFreshFinancialState } from '../maintenance';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(),
}));

describe('mantenimiento financiero', () => {
  const rpc = vi.fn();

  beforeEach(() => {
    rpc.mockReset();
    vi.mocked(createSupabaseServerClient).mockResolvedValue({
      rpc,
    } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => vi.restoreAllMocks());

  it('confirma un intento exitoso aunque no haya generado movimientos', async () => {
    rpc.mockResolvedValue({ data: { incomes_generated: 0 }, error: null });
    await expect(ensureFreshFinancialState()).resolves.toBe('succeeded');
    expect(rpc).toHaveBeenCalledExactlyOnceWith('refresh_my_financial_state');
  });

  it('marca el intento no confirmado cuando Supabase devuelve un error', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: 'P0001' } });
    await expect(ensureFreshFinancialState()).resolves.toBe('unconfirmed');
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it('marca el intento no confirmado si se pierde la respuesta, sin reintentar', async () => {
    rpc.mockRejectedValue(new Error('Conexión interrumpida'));
    await expect(ensureFreshFinancialState()).resolves.toBe('unconfirmed');
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it('propaga un rechazo de sesión por el catch y conserva la causa', async () => {
    const cause = { code: 'PT401', message: 'SESSION_INVALID' };
    rpc.mockResolvedValue({ data: null, error: cause });
    const error = await ensureFreshFinancialState().catch(
      (failure: unknown) => failure,
    );
    expect(error).toBeInstanceOf(DataAuthorizationError);
    expect((error as Error).cause).toBe(cause);
    expect(console.error).not.toHaveBeenCalled();
  });
});
