import { beforeEach, describe, expect, it, vi } from 'vitest';

import { refreshCurrentRoute } from '@/lib/revalidation';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { deleteCreditAction, updateCreditAction } from './credits/actions';
import {
  deleteAccountAction,
  rescheduleAccountAction,
  updateAccountAction,
} from './simple-accounts/actions';

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(),
}));
vi.mock('@/lib/revalidation', () => ({
  refreshCurrentRoute: vi.fn(),
}));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));

const id = '123e4567-e89b-42d3-a456-426614174000';
const revision = '9007199254740993';
const rpc = vi.fn();
const credit = {
  id,
  title: 'Crédito',
  categoryId: '',
  mode: 'CALCULATED',
  principal: '100.00',
  interestRate: '0',
  rateType: 'PERIODIC',
  installmentCount: '2',
  historicalPaidInstallments: '0',
  startDate: '2028-01-01',
  firstDueDate: '2028-02-01',
  expectedRevision: revision,
};
const account = {
  id,
  title: 'Cuenta',
  categoryId: '',
  type: 'ACCOUNT_PAYABLE',
  amount: '100.00',
  dueDate: '2028-02-01',
  expectedRevision: revision,
};
const reschedule = {
  accountId: id,
  newDueDate: '2028-03-01',
  reason: 'Nuevo plazo',
  requestId: id,
  expectedRevision: revision,
};

beforeEach(() => {
  vi.clearAllMocks();
  rpc.mockReset();
  vi.mocked(createSupabaseServerClient).mockResolvedValue({
    rpc,
  } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
});

describe.each([
  {
    name: 'update_credit',
    conflict: 'CREDIT_EDIT_CONFLICT',
    action: updateCreditAction,
    input: credit,
  },
  {
    name: 'update_simple_account',
    conflict: 'SIMPLE_ACCOUNT_EDIT_CONFLICT',
    action: updateAccountAction,
    input: account,
  },
  {
    name: 'delete_credit',
    conflict: 'CREDIT_DELETE_CONFLICT',
    action: deleteCreditAction,
    input: { id, expectedRevision: revision },
  },
  {
    name: 'delete_simple_account',
    conflict: 'SIMPLE_ACCOUNT_DELETE_CONFLICT',
    action: deleteAccountAction,
    input: { id, expectedRevision: revision },
  },
  {
    name: 'reschedule_simple_account',
    conflict: 'SIMPLE_ACCOUNT_RESCHEDULE_CONFLICT',
    action: rescheduleAccountAction,
    input: reschedule,
  },
])('$name', ({ name, conflict, action, input }) => {
  it('passes the decimal text revision to the RPC on success', async () => {
    rpc.mockResolvedValue({ error: null, data: id });
    await action(input);
    expect(rpc).toHaveBeenCalledExactlyOnceWith(
      name,
      expect.objectContaining({ p_expected_revision: revision }),
    );
    expect(refreshCurrentRoute).toHaveBeenCalledOnce();
  });

  it.each([undefined, null, 1, '0', '01', '1e3'])(
    'rejects missing or invalid revision %j without calling Supabase',
    async (expectedRevision) => {
      const result = await action({ ...input, expectedRevision });
      expect(result.status).toBe('error');
      if (name.startsWith('update_') || name === 'reschedule_simple_account') {
        expect(result.fieldErrors).toMatchObject({
          expectedRevision: [expect.any(String)],
        });
      }
      expect(createSupabaseServerClient).not.toHaveBeenCalled();
      expect(rpc).not.toHaveBeenCalled();
    },
  );

  it('returns a distinct conflict without revalidating or retrying', async () => {
    rpc.mockResolvedValue({
      status: 400,
      error: { message: conflict },
    });
    expect(await action(input)).toMatchObject({
      status: 'error',
      reason: 'conflict',
    });
    expect(rpc).toHaveBeenCalledOnce();
    expect(refreshCurrentRoute).not.toHaveBeenCalled();
  });

  it.each([0, 408, 503])(
    'reports uncertain result for status %s, without retrying',
    async (status) => {
      rpc.mockResolvedValue({ status, error: { message: 'unavailable' } });
      expect(await action(input)).toMatchObject({
        status: 'error',
        reason: 'uncertain',
      });
      expect(rpc).toHaveBeenCalledOnce();
      expect(refreshCurrentRoute).not.toHaveBeenCalled();
    },
  );
});

it('retries an uncertain reschedule with the exact same receipt, revision and parameters', async () => {
  rpc
    .mockResolvedValueOnce({ status: 0, error: { message: 'fetch failed' } })
    .mockResolvedValueOnce({ data: id, error: null });
  expect(await rescheduleAccountAction(reschedule)).toMatchObject({
    status: 'error',
    reason: 'uncertain',
  });
  expect(await rescheduleAccountAction(reschedule)).toMatchObject({
    status: 'success',
  });
  expect(rpc.mock.calls[1]).toEqual(rpc.mock.calls[0]);
  expect(rpc.mock.calls[0]?.[1]).toMatchObject({
    p_request_id: id,
    p_expected_revision: revision,
    p_new_due_date: '2028-03-01',
  });
});
