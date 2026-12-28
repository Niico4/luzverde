import { beforeEach, describe, expect, it, vi } from 'vitest';

const { from, rpc, loadCategories, getCategoryOptions } = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
  loadCategories: vi.fn(),
  getCategoryOptions: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: async () => ({ from, rpc }),
}));
vi.mock('@/modules/categories/queries', () => ({
  loadCategories,
  getCategoryOptions,
}));

import { compareCreditPayments, getCreditDetail } from './queries';

const creditId = '123e4567-e89b-42d3-a456-426614174000';
const userId = '223e4567-e89b-42d3-a456-426614174000';
const requestId = '323e4567-e89b-42d3-a456-426614174000';
const categoryId = '423e4567-e89b-42d3-a456-426614174000';
const installmentId = '523e4567-e89b-42d3-a456-426614174000';
const installmentPaymentId = '623e4567-e89b-42d3-a456-426614174000';
const settlementPaymentId = '723e4567-e89b-42d3-a456-426614174000';

const baseCredit = {
  id: creditId,
  user_id: userId,
  category_id: categoryId,
  request_id: requestId,
  title: 'Crédito grande',
  description: null,
  creditor_name: null,
  mode: 'CALCULATED',
  known_installment_amount: null,
  principal_amount: '900000000000.00',
  interest_rate: '10.000000',
  rate_type: 'PERIODIC',
  installment_count: 2,
  start_date: '2028-01-01',
  first_due_date: '2028-02-01',
  amortization_type: 'FIXED',
  state: 'active',
  settled_at: null,
  settlement_total: null,
  created_at: '2028-01-01T12:00:00+00:00',
  updated_at: '2028-01-01T12:00:00+00:00',
  edit_revision: '9007199254740993',
};

const installment = {
  id: installmentId,
  credit_id: creditId,
  user_id: userId,
  installment_number: 1,
  due_date: '2028-02-01',
  principal_amount: '450000000000.00',
  interest_amount: '45000000000.00',
  total_amount: '495000000000.00',
  remaining_balance: '495000000000.00',
  state: 'pending',
  paid_at: null,
  paid_business_date: null,
  created_at: '2028-01-01T12:00:00+00:00',
  updated_at: '2028-01-01T12:00:00+00:00',
};

const installmentPaymentRow = {
  id: installmentPaymentId,
  user_id: userId,
  installment_id: installmentId,
  simple_account_id: null,
  credit_id: null,
  idempotency_key: '823e4567-e89b-42d3-a456-426614174000',
  amount: '100.00',
  paid_at: '2028-02-01T12:00:00+00:00',
  business_date: '2028-02-01',
  recorded_at: '2028-02-01T12:00:00+00:00',
  created_at: '2028-02-01T12:00:00+00:00',
};

const settlementPayment = {
  id: settlementPaymentId,
  user_id: userId,
  installment_id: null,
  simple_account_id: null,
  credit_id: creditId,
  idempotency_key: '923e4567-e89b-42d3-a456-426614174000',
  amount: '200.00',
  paid_at: '2028-02-02T12:00:00+00:00',
  business_date: '2028-02-02',
  recorded_at: '2028-02-02T12:00:00+00:00',
  created_at: '2028-02-02T12:00:00+00:00',
};

const makePayment = ({
  id,
  businessDate,
  recordedAt,
  settlement = false,
}: {
  id: string;
  businessDate: string;
  recordedAt: string;
  settlement?: boolean;
}) => ({
  id,
  user_id: userId,
  installment_id: settlement ? null : installmentId,
  simple_account_id: null,
  credit_id: settlement ? creditId : null,
  idempotency_key: id,
  amount: '100.00',
  paid_at: recordedAt,
  business_date: businessDate,
  recorded_at: recordedAt,
  created_at: recordedAt,
});

const quote = {
  principal_remaining: '900000000000.00',
  contractual_remaining: '1037190082644.62',
};

const category = {
  id: categoryId,
  name: 'Categoría visible',
  entity_scope: 'CREDIT' as const,
  is_system: true,
  user_id: null,
};

const ok = (data: unknown) => ({ data, error: null, status: 200 });

let creditResponse: { data: unknown; error: unknown; status?: number };
let installmentsResponse: { data: unknown; error: unknown; status?: number };
let installmentPaymentsResponse: {
  data: unknown;
  error: unknown;
  status?: number;
};
let settlementPaymentsResponse: {
  data: unknown;
  error: unknown;
  status?: number;
};
let quoteResponse: { data: unknown; error: unknown; status?: number };
let snapshotTransportError: Error | null;

beforeEach(() => {
  vi.clearAllMocks();
  creditResponse = ok(baseCredit);
  installmentsResponse = ok([installment]);
  installmentPaymentsResponse = ok([installmentPaymentRow]);
  settlementPaymentsResponse = ok([settlementPayment]);
  quoteResponse = ok(quote);
  snapshotTransportError = null;
  loadCategories.mockResolvedValue(new Map([[categoryId, category]]));
  getCategoryOptions.mockResolvedValue([]);
  from.mockImplementation((table: string) => {
    if (table === 'credits_decimal') {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => creditResponse,
          }),
        }),
      };
    }

    if (table === 'installments_decimal') {
      return {
        select: () => ({
          eq: () => ({
            order: async () => installmentsResponse,
          }),
        }),
      };
    }

    if (table === 'payments_decimal') {
      return {
        select: (columns: string) => ({
          eq: () => ({
            order: async () =>
              columns.includes('installments')
                ? installmentPaymentsResponse
                : settlementPaymentsResponse,
          }),
        }),
      };
    }

    throw new Error(`Unexpected table: ${table}`);
  });
  rpc.mockImplementation((name: string) => {
    if (name !== 'get_credit_detail_snapshot') {
      throw new Error(`Unexpected RPC: ${name}`);
    }
    if (snapshotTransportError) throw snapshotTransportError;
    if (quoteResponse.error) return quoteResponse;
    return Promise.resolve(
      ok(
        creditResponse.data
          ? {
              credit: creditResponse.data,
              installments: installmentsResponse.data,
              settlement_quote: quoteResponse.data,
              payments: [
                ...(installmentPaymentsResponse.data as object[]),
                ...(settlementPaymentsResponse.data as object[]),
              ],
            }
          : null,
      ),
    );
  });
});

describe('getCreditDetail', () => {
  it.each(['CALCULATED', 'KNOWN'] as const)(
    'returns the %s credit, installments, payments and quote without category options',
    async (mode) => {
      creditResponse = ok({
        ...baseCredit,
        mode,
        known_installment_amount: mode === 'KNOWN' ? '495000000000.00' : null,
        principal_amount: mode === 'CALCULATED' ? '900000000000.00' : null,
        interest_rate: mode === 'CALCULATED' ? '10.000000' : null,
        rate_type: mode === 'CALCULATED' ? 'PERIODIC' : null,
      });

      const detail = await getCreditDetail(creditId);

      expect(detail).not.toBeNull();
      expect(detail?.credit).toMatchObject({
        id: creditId,
        mode,
        category,
      });
      expect(detail?.installments).toEqual([installment]);
      expect(detail?.settlementQuote).toEqual(quote);
      expect(detail?.payments).toEqual([
        {
          ...settlementPayment,
          account_type: null,
          account_title: null,
          credit_title: 'Crédito grande',
        },
        {
          ...installmentPaymentRow,
          account_type: null,
          account_title: null,
          credit_title: 'Crédito grande',
        },
      ]);
      expect(detail).not.toHaveProperty('categoryOptions');
      expect(loadCategories).toHaveBeenCalledOnce();
      expect(getCategoryOptions).not.toHaveBeenCalled();
      expect(rpc).toHaveBeenCalledTimes(1);
      expect(rpc).toHaveBeenCalledWith('get_credit_detail_snapshot', {
        p_credit_id: creditId,
      });
    },
  );

  it.each(['Categoría visible', 'Categoría oculta'])(
    'attaches a %s category without loading category options',
    async (name) => {
      loadCategories.mockResolvedValue(
        new Map([[categoryId, { ...category, name }]]),
      );

      const detail = await getCreditDetail(creditId);

      expect(detail?.credit.category).toEqual({ ...category, name });
      expect(getCategoryOptions).not.toHaveBeenCalled();
    },
  );

  it('does not make additional payment queries when there are no installments', async () => {
    installmentsResponse = ok([]);
    installmentPaymentsResponse = ok([]);

    const detail = await getCreditDetail(creditId);

    expect(detail?.installments).toEqual([]);
    expect(detail?.payments).toHaveLength(1);
    expect(from).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledOnce();
  });

  it('reads a contractual quote above the individual amount limit exactly', async () => {
    const detail = await getCreditDetail(creditId);

    expect(detail?.settlementQuote).toEqual(quote);
    expect(detail?.settlementQuote.contractual_remaining).toBe(
      '1037190082644.62',
    );
  });

  it.each(['CALCULATED', 'KNOWN'] as const)(
    'orders same-day %s installment and settlement payments by recorded instant',
    async (mode) => {
      creditResponse = ok({
        ...baseCredit,
        mode,
        known_installment_amount: mode === 'KNOWN' ? '495000000000.00' : null,
        principal_amount: mode === 'CALCULATED' ? '900000000000.00' : null,
        interest_rate: mode === 'CALCULATED' ? '10.000000' : null,
        rate_type: mode === 'CALCULATED' ? 'PERIODIC' : null,
      });
      const middleId = '20000000-0000-4000-8000-000000000002';
      const oldestId = '30000000-0000-4000-8000-000000000003';
      const newestId = '10000000-0000-4000-8000-000000000001';
      installmentPaymentsResponse = ok([
        makePayment({
          id: middleId,
          businessDate: '2028-02-01',
          recordedAt: '2028-02-01T12:00:00.123455+00:00',
        }),
        makePayment({
          id: oldestId,
          businessDate: '2028-02-01',
          recordedAt: '2028-02-01T12:00:00.123454+00:00',
        }),
      ]);
      settlementPaymentsResponse = ok([
        makePayment({
          id: newestId,
          businessDate: '2028-02-01',
          recordedAt: '2028-02-01T12:00:00.123456+00:00',
          settlement: true,
        }),
      ]);

      const detail = await getCreditDetail(creditId);

      expect(detail?.payments.map(({ id }) => id)).toEqual([
        newestId,
        middleId,
        oldestId,
      ]);
      expect(detail?.credit).toMatchObject({
        id: creditId,
        mode,
        state: 'active',
        category,
      });
      expect(detail?.installments).toEqual([installment]);
      expect(detail?.settlementQuote).toEqual(quote);
      expect(rpc).toHaveBeenCalledTimes(1);
    },
  );

  it('breaks same-day equal recorded instants by descending payment id', async () => {
    const lowId = '50000000-0000-4000-8000-000000000001';
    const middleId = 'a0000000-0000-4000-8000-000000000002';
    const highId = 'f0000000-0000-4000-8000-000000000003';
    const recordedAt = '2028-02-01T12:00:00.123456+00:00';
    installmentPaymentsResponse = ok([
      makePayment({ id: lowId, businessDate: '2028-02-01', recordedAt }),
      makePayment({ id: highId, businessDate: '2028-02-01', recordedAt }),
    ]);
    settlementPaymentsResponse = ok([
      makePayment({
        id: middleId,
        businessDate: '2028-02-01',
        recordedAt,
        settlement: true,
      }),
    ]);

    const detail = await getCreditDetail(creditId);

    expect(detail?.payments.map(({ id }) => id)).toEqual([
      highId,
      middleId,
      lowId,
    ]);
  });

  it('keeps an empty payment history empty', async () => {
    installmentPaymentsResponse = ok([]);
    settlementPaymentsResponse = ok([]);

    const detail = await getCreditDetail(creditId);

    expect(detail?.payments).toEqual([]);
    expect(detail?.credit.state).toBe('active');
    expect(detail?.settlementQuote).toEqual(quote);
  });

  it('propagates Data API failures from the quote and payment queries', async () => {
    const unavailable = { code: 'PGRST000', message: 'Database unavailable' };
    quoteResponse = { data: null, error: unavailable, status: 503 };

    await expect(getCreditDetail(creditId)).rejects.toMatchObject({
      cause: unavailable,
    });

    quoteResponse = ok(quote);
    const transport = new TypeError('fetch failed');
    snapshotTransportError = transport;

    await expect(getCreditDetail(creditId)).rejects.toBe(transport);
  });
});

describe('compareCreditPayments', () => {
  const movement = (
    id: string,
    business_date: string,
    recorded_at: string,
  ) => ({ id, business_date, recorded_at });

  it('orders by business date, recorded instant and id descending', () => {
    expect(
      compareCreditPayments(
        movement(
          '00000000-0000-4000-8000-000000000001',
          '2028-02-02',
          '2028-02-01T12:00:00+00:00',
        ),
        movement(
          '00000000-0000-4000-8000-000000000002',
          '2028-02-01',
          '2028-02-05T12:00:00+00:00',
        ),
      ),
    ).toBe(-1);
    expect(
      compareCreditPayments(
        movement(
          '00000000-0000-4000-8000-000000000002',
          '2028-02-01',
          '2028-02-01T12:00:00+00:00',
        ),
        movement(
          '00000000-0000-4000-8000-000000000001',
          '2028-02-01',
          '2028-02-01T12:00:01+00:00',
        ),
      ),
    ).toBe(1);
    expect(
      compareCreditPayments(
        movement(
          'b0000000-0000-4000-8000-000000000002',
          '2028-02-01',
          '2028-02-01T12:00:00+00:00',
        ),
        movement(
          'a0000000-0000-4000-8000-000000000001',
          '2028-02-01',
          '2028-02-01T12:00:00+00:00',
        ),
      ),
    ).toBe(-1);
  });

  it('preserves sub-millisecond precision and normalizes explicit offsets', () => {
    const date = '2028-02-01';
    const id = '00000000-0000-4000-8000-000000000001';

    expect(
      compareCreditPayments(
        movement(id, date, '2028-02-01T12:00:00.123456+00:00'),
        movement(id, date, '2028-02-01T12:00:00.123455+00:00'),
      ),
    ).toBe(-1);
    expect(
      compareCreditPayments(
        movement(id, date, '2028-02-01T12:00:00.123456+00:00'),
        movement(id, date, '2028-02-01T12:00:00.123457+00:00'),
      ),
    ).toBe(1);
    expect(
      compareCreditPayments(
        movement(id, date, '2028-02-01T12:00:00.1+00:00'),
        movement(id, date, '2028-02-01T12:00:00.100000+00:00'),
      ),
    ).toBe(0);
    expect(
      compareCreditPayments(
        movement(id, date, '2028-02-01T12:00:00.123456+00:00'),
        movement(id, date, '2028-02-01T07:00:00.123456-05:00'),
      ),
    ).toBe(0);
    expect(
      compareCreditPayments(
        movement(id, date, '2028-02-01T12:00:00Z'),
        movement(id, date, '2028-02-01T12:00:00+00:00'),
      ),
    ).toBe(0);
  });

  it('is antisymmetric, transitive and returns zero for equivalent movements', () => {
    const first = movement(
      'a0000000-0000-4000-8000-000000000001',
      '2028-02-01',
      '2028-02-01T12:00:00+00:00',
    );
    const second = movement(
      'b0000000-0000-4000-8000-000000000002',
      '2028-02-01',
      '2028-02-01T12:00:00.000001+00:00',
    );
    const third = movement(
      'c0000000-0000-4000-8000-000000000003',
      '2028-02-01',
      '2028-02-01T07:00:00-05:00',
    );
    const fourth = movement(
      'd0000000-0000-4000-8000-000000000004',
      '2028-02-02',
      '2028-01-01T00:00:00.000001+00:00',
    );
    const movements = [first, second, third, fourth];

    const sign = (value: number) => Math.sign(value) || 0;

    for (const a of movements) {
      expect(compareCreditPayments(a, a)).toBe(0);
      expect(compareCreditPayments(a, { ...a })).toBe(0);
      for (const b of movements) {
        expect(Math.abs(compareCreditPayments(a, b))).toBeLessThanOrEqual(1);
        expect(
          sign(compareCreditPayments(a, b)) + sign(compareCreditPayments(b, a)),
        ).toBe(0);
        for (const c of movements) {
          if (
            compareCreditPayments(a, b) < 0 &&
            compareCreditPayments(b, c) < 0
          ) {
            expect(compareCreditPayments(a, c)).toBe(-1);
          }
        }
      }
    }

    const expected = [fourth.id, second.id, third.id, first.id];
    for (const permutation of [
      movements,
      [...movements].reverse(),
      [third, first, fourth, second],
    ]) {
      expect(
        [...permutation].sort(compareCreditPayments).map(({ id }) => id),
      ).toEqual(expected);
    }
  });
});
