import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createSupabaseServerClient } from '@/lib/supabase/server';
import { settleCreditAction } from '@/modules/obligations/credits/actions';

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(),
}));
vi.mock('@/lib/revalidation', () => ({
  refreshCurrentRoute: vi.fn(),
}));

const rpc = vi.fn().mockResolvedValue({ data: null, error: null });
const baseInput = {
  creditId: '123e4567-e89b-42d3-a456-426614174000',
  idempotencyKey: '223e4567-e89b-42d3-a456-426614174000',
  amount: '500000000000.00',
  principalRemaining: '900000000000.00',
  contractualRemaining: '1037190082644.62',
};

describe('settleCreditAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createSupabaseServerClient).mockResolvedValue({
      rpc,
    } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
  });

  it('sends an aggregate contractual quote with a valid individual payment', async () => {
    const result = await settleCreditAction(baseInput);

    expect(result.status).toBe('success');
    expect(rpc).toHaveBeenCalledWith('settle_credit', {
      p_credit_id: baseInput.creditId,
      p_idempotency_key: baseInput.idempotencyKey,
      p_amount: '500000000000.00',
      p_expected_principal: '900000000000.00',
      p_expected_contractual: '1037190082644.62',
    });
  });

  it('rejects an individual payment above the money limit before calling Supabase', async () => {
    const result = await settleCreditAction({
      ...baseInput,
      amount: '1000000000000.00',
    });

    expect(result.status).toBe('error');
    expect(rpc).not.toHaveBeenCalled();
  });
});
