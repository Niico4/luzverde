import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createCreditAction } from '@/modules/obligations/credits/actions';
import { creditSchema } from '@/modules/obligations/credits/schema';
import {
  createAccountAction,
  rescheduleAccountAction,
} from '@/modules/obligations/simple-accounts/actions';
import {
  accountSchema,
  rescheduleSchema,
} from '@/modules/obligations/simple-accounts/schema';

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(),
}));
vi.mock('@/lib/revalidation', () => ({
  refreshCurrentRoute: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
}));

const requestId = '123e4567-e89b-42d3-a456-426614174000';
const entityId = '223e4567-e89b-42d3-a456-426614174000';
const rpc = vi.fn().mockResolvedValue({ data: entityId, error: null });

describe.each([
  {
    action: createAccountAction,
    rpcName: 'create_simple_account',
    formSchema: accountSchema,
    input: {
      title: 'Cuenta',
      categoryId: '',
      type: 'ACCOUNT_PAYABLE',
      amount: '100.00',
      dueDate: '2028-02-01',
      historicalPaidAmount: '',
    },
  },
  {
    action: rescheduleAccountAction,
    rpcName: 'reschedule_simple_account',
    formSchema: rescheduleSchema,
    input: {
      accountId: entityId,
      newDueDate: '2028-03-01',
      expectedRevision: '1',
    },
  },
  {
    action: createCreditAction,
    rpcName: 'create_credit',
    formSchema: creditSchema,
    input: {
      title: 'Crédito',
      categoryId: '',
      mode: 'KNOWN',
      knownInstallmentAmount: '100.00',
      installmentCount: '3',
      historicalPaidInstallments: '0',
      startDate: '2028-01-01',
      firstDueDate: '2028-02-01',
    },
  },
])('$rpcName', ({ action, rpcName, formSchema, input }) => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createSupabaseServerClient).mockResolvedValue({
      rpc,
    } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
  });

  it.each([
    ['ausente', {}],
    ['inválido', { requestId: 'no-es-uuid' }],
  ])('rechaza un requestId %s antes de acceder a Supabase', async (_, key) => {
    expect(await action({ ...input, ...key })).toMatchObject({
      status: 'error',
      fieldErrors: { requestId: expect.arrayContaining([expect.any(String)]) },
    });
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('acepta el formulario sin llave y envía el mismo payload al reintentar', async () => {
    const form = formSchema.parse(input);
    const payload = { ...form, requestId };

    await action(payload);
    await action(payload);

    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc).toHaveBeenNthCalledWith(
      1,
      rpcName,
      expect.objectContaining({ p_request_id: requestId }),
    );
    expect(rpc.mock.calls[1]).toEqual(rpc.mock.calls[0]);
  });
});
