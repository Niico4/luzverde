import { beforeEach, expect, it, vi } from 'vitest';

import { refreshCurrentRoute } from '@/lib/revalidation';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import {
  createIncomeAction,
  deleteIncomeAction,
  endIncomeRecurrenceAction,
  receiveIncomeAction,
  updateIncomeAction,
} from './actions';

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(),
}));
vi.mock('@/lib/revalidation', () => ({ refreshCurrentRoute: vi.fn() }));

const id = '123e4567-e89b-42d3-a456-426614174000';
const input = {
  id,
  title: 'Ingreso',
  amount: '10.00',
  scheduledDate: '2026-12-21',
  categoryId: '',
  isRecurring: false,
  expectedRevision: '9007199254740993',
};
const rpc = vi.fn();
const receipt = { id, expectedAmount: '999999999999.99', idempotencyKey: id };

it.each([
  [true, true, 'La recurrencia ya estaba finalizada.'],
  [false, false, 'Recurrencia finalizada.'],
] as const)(
  'reports close outcome deleted=%s replay=%s',
  async (rootDeleted, replay, message) => {
    rpc.mockResolvedValue({
      data: { root_deleted: rootDeleted, already_finalized: replay },
      error: null,
    });
    expect(await endIncomeRecurrenceAction(id)).toMatchObject({
      status: 'success',
      rootDeleted,
      message,
    });
    expect(rpc).toHaveBeenCalledExactlyOnceWith('end_income_recurrence', {
      p_income_id: id,
    });
  },
);

it('allows a close with unknown outcome to be retried without inventing a success', async () => {
  rpc.mockResolvedValue({ status: 503, error: { message: 'unavailable' } });
  expect(await endIncomeRecurrenceAction(id)).toMatchObject({
    status: 'error',
    uncertain: true,
  });
});

beforeEach(() => {
  vi.clearAllMocks();
  rpc.mockReset();
  vi.mocked(createSupabaseServerClient).mockResolvedValue({
    rpc,
  } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
});

it('sends the original revision exactly and returns an explicit conflict', async () => {
  rpc.mockResolvedValue({
    status: 400,
    error: { message: 'INCOME_EDIT_CONFLICT' },
  });
  expect(await updateIncomeAction(input)).toMatchObject({
    status: 'error',
    reason: 'conflict',
    message: expect.stringContaining('El ingreso cambió'),
  });
  expect(rpc).toHaveBeenCalledExactlyOnceWith(
    'update_income',
    expect.objectContaining({
      p_expected_revision: '9007199254740993',
      p_amount: '10.00',
    }),
  );
});

it.each([undefined, 1, '0', '01', '1e3'])(
  'rejects noncanonical revision %j before the RPC',
  async (expectedRevision) => {
    expect(
      await updateIncomeAction({ ...input, expectedRevision }),
    ).toMatchObject({
      status: 'error',
      fieldErrors: { expectedRevision: [expect.any(String)] },
    });
    expect(rpc).not.toHaveBeenCalled();
  },
);

it('marks an unavailable edit response as uncertain without retrying', async () => {
  rpc.mockResolvedValue({ status: 503, error: { message: 'unavailable' } });
  expect(await updateIncomeAction(input)).toMatchObject({
    status: 'error',
    reason: 'uncertain',
  });
  expect(rpc).toHaveBeenCalledOnce();
});

it.each([
  { id: 'invalid' },
  { idempotencyKey: 'invalid' },
  { expectedAmount: 10 },
  { expectedAmount: '1,99' },
  { expectedAmount: '0.00' },
  { expectedAmount: '1000000000000.00' },
])('rejects invalid receipt inputs %j', async (invalid) => {
  expect(await receiveIncomeAction({ ...receipt, ...invalid })).toMatchObject({
    status: 'error',
  });
  expect(rpc).not.toHaveBeenCalled();
});

it.each([
  'INCOME_AMOUNT_CHANGED',
  'INCOME_ALREADY_RECEIVED',
  'IDEMPOTENCY_KEY_REUSED',
])('returns a refresh instruction for %s', async (message) => {
  rpc.mockResolvedValue({ status: 400, error: { message } });
  expect(await receiveIncomeAction(receipt)).toMatchObject({
    status: 'error',
    reason: 'refresh',
  });
});

it('signals a rejected session without marking the receipt uncertain', async () => {
  rpc.mockResolvedValue({ status: 401, error: { message: 'SESSION_INVALID' } });
  expect(await receiveIncomeAction(receipt)).toMatchObject({
    status: 'error',
    message: expect.stringContaining('Vuelve a iniciar sesión'),
  });
});

it('preserves decimal text and key across an uncertain response and replay', async () => {
  rpc
    .mockResolvedValueOnce({ status: 0, error: { message: 'fetch failed' } })
    .mockResolvedValueOnce({ status: 200, data: id, error: null });
  expect(await receiveIncomeAction(receipt)).toMatchObject({
    status: 'error',
    reason: 'uncertain',
  });
  expect(await receiveIncomeAction(receipt)).toMatchObject({
    status: 'success',
  });
  const expected = [
    'receive_income',
    {
      p_income_id: id,
      p_expected_amount: receipt.expectedAmount,
      p_idempotency_key: id,
    },
  ];
  expect(rpc.mock.calls).toEqual([expected, expected]);
});

it.each([createIncomeAction, updateIncomeAction])(
  'returns field errors without writing from %s',
  async (action) => {
    const result = await action({ ...input, amount: '0', title: '' });
    expect(result).toMatchObject({
      status: 'error',
      fieldErrors: {
        amount: [expect.any(String)],
        title: [expect.any(String)],
      },
    });
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
  },
);

it.each([
  ['RECURRENCE_CHANGE_REQUIRES_NEW_SERIES', 'crea un nuevo ingreso'],
  ['SESSION_INVALID', 'Vuelve a iniciar sesión'],
  ['LEGAL_ACCEPTANCE_REQUIRED', 'acepta los términos'],
  ['private database diagnostics', 'No pudimos completar la acción'],
])('returns a safe message for %s', async (message, expected) => {
  rpc.mockResolvedValue({ error: { message } });
  const result = await updateIncomeAction(input);
  expect(result.status).toBe('error');
  expect(result.message).toContain(expected);
  expect(result.message).not.toContain(message);
});

it('leaves lost write responses to the caller’s uncertain-result path', async () => {
  const error = new TypeError('fetch failed');
  rpc.mockRejectedValue(error);
  await expect(createIncomeAction({ ...input, requestId: id })).rejects.toBe(
    error,
  );
  expect(rpc).toHaveBeenCalledExactlyOnceWith(
    'create_income',
    expect.objectContaining({ p_request_id: id }),
  );
});

it.each([0, 408, 502, 503, 504])(
  'keeps a resolved status %i creation outcome uncertain',
  async (status) => {
    rpc.mockResolvedValue({
      status,
      error: { code: '', message: 'fetch failed' },
    });
    expect(await createIncomeAction({ ...input, requestId: id })).toMatchObject(
      {
        status: 'error',
        reason: 'uncertain',
        message: 'No pudimos confirmar la creación.',
      },
    );
    expect(rpc).toHaveBeenCalledExactlyOnceWith(
      'create_income',
      expect.objectContaining({ p_request_id: id }),
    );
  },
);

it.each([
  [401, 'PT401', 'SESSION_INVALID'],
  [403, 'PT403', 'LEGAL_ACCEPTANCE_REQUIRED'],
  [400, 'P0001', 'IDEMPOTENCY_KEY_REUSED'],
  [400, 'P0001', 'INVALID_AMOUNT'],
  [500, 'XX000', 'Database rejected the transaction'],
  [503, 'PGRST002', 'Schema cache unavailable'],
])(
  'does not classify a definitive creation rejection (%i %s) as uncertain',
  async (status, code, message) => {
    rpc.mockResolvedValue({ status, error: { code, message } });
    const result = await createIncomeAction({ ...input, requestId: id });
    expect(result.status).toBe('error');
    expect(result.reason).toBeUndefined();
  },
);

const deleteInput = {
  id,
  expectedRevision: '9007199254740993',
  confirmReceived: true,
};

it('deletes with the exact confirmed revision and received confirmation', async () => {
  rpc.mockResolvedValue({ data: null, error: null });
  expect(await deleteIncomeAction(deleteInput)).toMatchObject({
    status: 'success',
    message: 'Ingreso eliminado.',
  });
  expect(rpc).toHaveBeenCalledExactlyOnceWith('delete_income', {
    p_income_id: id,
    p_expected_revision: '9007199254740993',
    p_confirm_received: true,
  });
  expect(refreshCurrentRoute).toHaveBeenCalledOnce();
});

it('maps INCOME_DELETE_CONFLICT to a recoverable conflict without refreshing', async () => {
  rpc.mockResolvedValue({
    status: 400,
    error: { message: 'INCOME_DELETE_CONFLICT' },
  });
  expect(await deleteIncomeAction(deleteInput)).toMatchObject({
    status: 'error',
    reason: 'conflict',
    message: expect.stringContaining('El ingreso cambió'),
  });
  expect(rpc).toHaveBeenCalledExactlyOnceWith('delete_income', {
    p_income_id: id,
    p_expected_revision: '9007199254740993',
    p_confirm_received: true,
  });
  expect(refreshCurrentRoute).not.toHaveBeenCalled();
});

it.each([
  { expectedRevision: undefined },
  { expectedRevision: 1 },
  { expectedRevision: '0' },
  { expectedRevision: '01' },
  { expectedRevision: '1e3' },
  { id: 'invalid' },
  { confirmReceived: 'true' },
])('rejects invalid delete input %j before the RPC', async (invalid) => {
  expect(
    await deleteIncomeAction({ ...deleteInput, ...invalid }),
  ).toMatchObject({
    status: 'error',
    message: 'Los datos del ingreso no son válidos.',
  });
  expect(rpc).not.toHaveBeenCalled();
});

it.each([0, 408, 500, 502, 503, 504])(
  'keeps a resolved status %i delete outcome uncertain without a false success',
  async (status) => {
    rpc.mockResolvedValue({
      status,
      error: { code: '', message: 'fetch failed' },
    });
    const result = await deleteIncomeAction(deleteInput);
    expect(result).toMatchObject({
      status: 'error',
      reason: 'uncertain',
      message: expect.stringContaining('No pudimos confirmar la eliminación'),
    });
    expect(result.message).not.toContain('Ingreso eliminado');
    expect(refreshCurrentRoute).not.toHaveBeenCalled();
  },
);

it.each([
  ['INCOME_NOT_FOUND', 'No encontramos este ingreso.'],
  [
    'RECEIVED_INCOME_REQUIRES_CONFIRMATION',
    'ya fue recibido. Confirma que quieres ajustar',
  ],
  ['END_INCOME_RECURRENCE_FIRST', 'Termina la serie antes de eliminar'],
])(
  'returns a safe definitive delete error for %s',
  async (message, expected) => {
    rpc.mockResolvedValue({
      status: 400,
      error: { message: `private detail ${message}` },
    });
    const result = await deleteIncomeAction(deleteInput);
    expect(result).toMatchObject({
      status: 'error',
      message: expect.stringContaining(expected),
    });
    expect(result.reason).toBeUndefined();
    expect(result.message).not.toContain('private detail');
    expect(refreshCurrentRoute).not.toHaveBeenCalled();
  },
);
