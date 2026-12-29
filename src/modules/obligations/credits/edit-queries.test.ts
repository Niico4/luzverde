import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createSupabaseServerClient } from '@/lib/supabase/server';

import { getCreditForEdit } from './queries';

const { from, rpc, getCategoryOptions, loadCategories } = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
  getCategoryOptions: vi.fn(),
  loadCategories: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(),
}));
vi.mock('@/modules/categories/queries', () => ({
  getCategoryOptions,
  loadCategories,
}));

const creditId = '123e4567-e89b-42d3-a456-426614174000';
const categoryId = '223e4567-e89b-42d3-a456-426614174000';
const userId = '323e4567-e89b-42d3-a456-426614174000';
const requestId = '423e4567-e89b-42d3-a456-426614174000';

const creditRow = {
  id: creditId,
  user_id: userId,
  category_id: categoryId,
  request_id: requestId,
  title: 'Crédito editable',
  description: null,
  creditor_name: null,
  mode: 'CALCULATED' as const,
  known_installment_amount: null,
  principal_amount: '1000000.00',
  interest_rate: '10.000000',
  rate_type: 'PERIODIC' as const,
  installment_count: 360,
  start_date: '2026-12-01',
  first_due_date: '2027-01-01',
  amortization_type: 'FIXED',
  state: 'active' as const,
  settled_at: null,
  settlement_total: null,
  created_at: '2026-12-01T12:00:00+00:00',
  updated_at: '2026-12-01T12:00:00+00:00',
  edit_revision: '9007199254740993',
};

const category = {
  id: categoryId,
  user_id: null,
  name: 'Libre inversión',
  entity_scope: 'CREDIT' as const,
  is_system: true,
  created_at: '2026-12-01T12:00:00+00:00',
  updated_at: '2026-12-01T12:00:00+00:00',
  hidden: true,
};

type Query = {
  table: string;
  select: string;
  filters: unknown[][];
  limit?: number;
};

type MockResponse =
  | { data: unknown; error: unknown; status?: number }
  | { transportError: Error };

const ok = (data: unknown) => ({ data, error: null, status: 200 });
const empty = ok(null);

let creditResponse: MockResponse;
let installmentPaymentsResponse: MockResponse;
let settlementPaymentsResponse: MockResponse;
let paidInstallmentsResponse: MockResponse;
let queries: Query[];

const responseFor = (table: string, select: string) => {
  if (table === 'credits_decimal') return creditResponse;
  if (table === 'payments_decimal') {
    return select.includes('installments')
      ? installmentPaymentsResponse
      : settlementPaymentsResponse;
  }
  if (table === 'installments_decimal') return paidInstallmentsResponse;
  throw new Error(`Unexpected table: ${table}`);
};

beforeEach(() => {
  vi.clearAllMocks();
  queries = [];
  creditResponse = ok(creditRow);
  installmentPaymentsResponse = empty;
  settlementPaymentsResponse = empty;
  paidInstallmentsResponse = empty;

  from.mockImplementation((table: string) => {
    const query: Query = { table, select: '', filters: [] };
    queries.push(query);
    const builder = {
      select(columns: string) {
        query.select = columns;
        return builder;
      },
      eq(column: string, value: unknown) {
        query.filters.push(['eq', column, value]);
        return builder;
      },
      in(column: string, values: unknown[]) {
        query.filters.push(['in', column, values]);
        return builder;
      },
      limit(value: number) {
        query.limit = value;
        return builder;
      },
      async maybeSingle() {
        const response = responseFor(table, query.select);
        if ('transportError' in response) throw response.transportError;
        return response;
      },
    };
    return builder;
  });
  vi.mocked(createSupabaseServerClient).mockResolvedValue({
    from,
    rpc,
  } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
  getCategoryOptions.mockResolvedValue([category]);
  loadCategories.mockResolvedValue(new Map());
});

describe('getCreditForEdit', () => {
  it.each(['CALCULATED', 'KNOWN'] as const)(
    'allows editing an active %s credit without reading installments or quotes',
    async (mode) => {
      creditResponse = ok({
        ...creditRow,
        mode,
        known_installment_amount: mode === 'KNOWN' ? '3000.00' : null,
        principal_amount: mode === 'CALCULATED' ? '1000000.00' : null,
        interest_rate: mode === 'CALCULATED' ? '10.000000' : null,
        rate_type: mode === 'CALCULATED' ? 'PERIODIC' : null,
      });

      const edit = await getCreditForEdit(creditId);

      expect(edit?.canEdit).toBe(true);
      expect(edit?.credit).toMatchObject({
        id: creditId,
        mode,
        category_id: categoryId,
        edit_revision: '9007199254740993',
        category,
      });
      expect(edit?.categoryOptions).toEqual([category]);
      expect(getCategoryOptions).toHaveBeenCalledWith('CREDIT', categoryId);
      expect(rpc).not.toHaveBeenCalled();
      expect(loadCategories).not.toHaveBeenCalled();
      expect(queries).toEqual([
        {
          table: 'credits_decimal',
          select: '*',
          filters: [['eq', 'id', creditId]],
        },
        {
          table: 'payments_decimal',
          select: 'id,installments!inner()',
          filters: [['eq', 'installments.credit_id', creditId]],
          limit: 1,
        },
        {
          table: 'payments_decimal',
          select: 'id',
          filters: [['eq', 'credit_id', creditId]],
          limit: 1,
        },
        {
          table: 'installments_decimal',
          select: 'id',
          filters: [
            ['eq', 'credit_id', creditId],
            ['in', 'state', ['paid', 'paid_late']],
          ],
          limit: 1,
        },
      ]);
    },
  );

  it.each([
    ['an installment payment', 'installmentPaymentsResponse'],
    ['a settlement payment', 'settlementPaymentsResponse'],
    ['a paid installment', 'paidInstallmentsResponse'],
  ] as const)(
    'blocks editing with %s without loading category options',
    async (_, responseKey) => {
      const paymentResponse = ok({ id: creditId });
      if (responseKey === 'installmentPaymentsResponse') {
        installmentPaymentsResponse = paymentResponse;
      } else if (responseKey === 'settlementPaymentsResponse') {
        settlementPaymentsResponse = paymentResponse;
      } else {
        paidInstallmentsResponse = paymentResponse;
      }

      const edit = await getCreditForEdit(creditId);

      expect(edit?.canEdit).toBe(false);
      expect(edit?.categoryOptions).toEqual([]);
      expect(edit?.credit.category).toBeNull();
      expect(getCategoryOptions).not.toHaveBeenCalled();
      expect(queries).toHaveLength(4);
    },
  );

  it.each(['completed', 'liquidated'] as const)(
    'blocks editing a %s credit without loading category options',
    async (state) => {
      creditResponse = ok({ ...creditRow, state });

      const edit = await getCreditForEdit(creditId);

      expect(edit?.canEdit).toBe(false);
      expect(edit?.categoryOptions).toEqual([]);
      expect(getCategoryOptions).not.toHaveBeenCalled();
      expect(queries).toHaveLength(4);
    },
  );

  it('skips all data access for a malformed identifier', async () => {
    expect(await getCreditForEdit('not-a-uuid')).toBeNull();
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
    expect(from).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
    expect(getCategoryOptions).not.toHaveBeenCalled();
  });

  it('returns null for an absent credit without checking its history', async () => {
    creditResponse = empty;

    expect(await getCreditForEdit(creditId)).toBeNull();
    expect(queries).toHaveLength(1);
    expect(getCategoryOptions).not.toHaveBeenCalled();
  });

  it('propagates authorization, availability and transport failures', async () => {
    const denied = { code: 'PT401', message: 'SESSION_INVALID' };
    creditResponse = { data: null, error: denied, status: 401 };
    await expect(getCreditForEdit(creditId)).rejects.toMatchObject({
      name: 'DataAuthorizationError',
      reason: 'session-invalid',
      cause: denied,
    });

    const consent = { code: 'PT403', message: 'LEGAL_ACCEPTANCE_REQUIRED' };
    creditResponse = { data: null, error: consent, status: 403 };
    await expect(getCreditForEdit(creditId)).rejects.toMatchObject({
      name: 'DataAuthorizationError',
      reason: 'legal-acceptance-required',
      cause: consent,
    });

    const unavailable = { code: 'PGRST000', message: 'Database unavailable' };
    creditResponse = { data: null, error: unavailable, status: 503 };
    await expect(getCreditForEdit(creditId)).rejects.toMatchObject({
      cause: unavailable,
    });

    const transport = new TypeError('fetch failed');
    creditResponse = { transportError: transport };
    await expect(getCreditForEdit(creditId)).rejects.toBe(transport);
  });

  it('propagates history errors even when another payment check succeeds', async () => {
    installmentPaymentsResponse = ok({ id: creditId });
    const failure = { code: 'PGRST000', message: 'Database unavailable' };
    settlementPaymentsResponse = { data: null, error: failure, status: 503 };

    await expect(getCreditForEdit(creditId)).rejects.toMatchObject({
      cause: failure,
    });
    expect(queries).toHaveLength(4);
    expect(getCategoryOptions).not.toHaveBeenCalled();
  });

  it('propagates category option failures', async () => {
    const failure = new TypeError('fetch failed');
    getCategoryOptions.mockRejectedValue(failure);

    await expect(getCreditForEdit(creditId)).rejects.toBe(failure);
  });
});
