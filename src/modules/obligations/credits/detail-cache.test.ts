import { beforeEach, expect, it, vi } from 'vitest';

const { from, rpc, loadCategories } = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
  loadCategories: vi.fn(),
}));

type Clearable = { clear: () => void };

vi.mock('react', () => ({
  cache: (fn: (...args: unknown[]) => unknown) => {
    let memo = new Map<string, unknown>();
    const wrapped = (...args: unknown[]) => {
      const key = JSON.stringify(args);
      if (!memo.has(key)) {
        memo.set(
          key,
          Promise.resolve().then(() => fn(...args)),
        );
      }
      return memo.get(key);
    };
    (wrapped as unknown as Clearable).clear = () => {
      memo = new Map();
    };
    return wrapped;
  },
}));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: async () => ({ from, rpc }),
}));
vi.mock('@/modules/categories/queries', () => ({
  loadCategories,
  getCategoryOptions: vi.fn(),
}));

import { getCreditDetail } from './queries';

const creditId = '123e4567-e89b-42d3-a456-426614174000';
const userId = '223e4567-e89b-42d3-a456-426614174000';
const requestId = '323e4567-e89b-42d3-a456-426614174000';
const installmentId = '423e4567-e89b-42d3-a456-426614174000';
const categoryId = '523e4567-e89b-42d3-a456-426614174000';

const creditRow = {
  id: creditId,
  user_id: userId,
  category_id: categoryId,
  request_id: requestId,
  title: 'Crédito compartido',
  description: null,
  creditor_name: null,
  mode: 'CALCULATED',
  known_installment_amount: null,
  principal_amount: '100000.00',
  interest_rate: '0.000000',
  rate_type: 'PERIODIC',
  installment_count: 1,
  start_date: '2026-12-01',
  first_due_date: '2027-01-01',
  amortization_type: 'FIXED',
  state: 'active',
  settled_at: null,
  settlement_total: null,
  created_at: '2026-12-01T12:00:00+00:00',
  updated_at: '2026-12-01T12:00:00+00:00',
  edit_revision: '9007199254740993',
};

const installment = {
  id: installmentId,
  credit_id: creditId,
  user_id: userId,
  installment_number: 1,
  due_date: '2027-01-01',
  principal_amount: '100000.00',
  interest_amount: '0.00',
  total_amount: '100000.00',
  remaining_balance: '100000.00',
  state: 'pending',
  paid_at: null,
  paid_business_date: null,
  created_at: '2026-12-01T12:00:00+00:00',
  updated_at: '2026-12-01T12:00:00+00:00',
};

const quote = {
  principal_remaining: '100000.00',
  contractual_remaining: '100000.00',
};

beforeEach(() => {
  vi.clearAllMocks();
  (getCreditDetail as unknown as Clearable).clear();
  loadCategories.mockResolvedValue(
    new Map([
      [
        categoryId,
        {
          id: categoryId,
          name: 'Categoría',
          entity_scope: 'CREDIT',
          is_system: true,
          user_id: null,
        },
      ],
    ]),
  );
  from.mockImplementation((table: string) => {
    if (table === 'credits_decimal') {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: creditRow, error: null }),
          }),
        }),
      };
    }

    if (table === 'installments_decimal') {
      return {
        select: () => ({
          eq: () => ({
            order: async () => ({ data: [installment], error: null }),
          }),
        }),
      };
    }

    if (table === 'payments_decimal') {
      return {
        select: () => ({
          eq: () => ({
            order: async () => ({ data: [], error: null }),
          }),
        }),
      };
    }

    throw new Error(`Unexpected table: ${table}`);
  });
  rpc.mockReturnValue({
    single: async () => ({ data: quote, error: null }),
  });
});

it('shares one detail read and one quote between metadata and page in the same render', async () => {
  const [metadataDetail, pageDetail] = await Promise.all([
    getCreditDetail(creditId),
    getCreditDetail(creditId),
  ]);

  expect(pageDetail).toBe(metadataDetail);
  expect(pageDetail?.credit.title).toBe('Crédito compartido');
  expect(pageDetail?.settlementQuote).toEqual(quote);
  expect(rpc).toHaveBeenCalledTimes(1);
  expect(rpc).toHaveBeenCalledWith('get_credit_settlement_quote', {
    p_credit_id: creditId,
  });
  expect(loadCategories).toHaveBeenCalledTimes(1);
  expect(from).toHaveBeenCalledTimes(4);

  expect(await getCreditDetail(creditId)).toBe(metadataDetail);
  expect(rpc).toHaveBeenCalledTimes(1);
});
