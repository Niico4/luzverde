import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, expect, it, vi } from 'vitest';

import IncomesPage from '@/app/(app)/incomes/page';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { loadCategories } from '@/modules/categories/queries';

import { getIncomeDetail } from '../queries';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(),
}));
vi.mock('@/modules/categories/queries', () => ({
  loadCategories: vi.fn(),
}));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

const id = '123e4567-e89b-42d3-a456-426614174000';
const today = '2026-12-21';
const maybeSingle = vi.fn();
const rpc = vi.fn();
const from = vi.fn(() => ({
  select: () => ({ eq: () => ({ maybeSingle }) }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  rpc.mockReset();
  maybeSingle.mockReset();
  vi.mocked(createSupabaseServerClient).mockResolvedValue({
    from,
    rpc,
  } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
  vi.mocked(loadCategories).mockResolvedValue(new Map());
});

it('skips the client and categories for an invalid income ID', async () => {
  await expect(getIncomeDetail('not-a-uuid')).resolves.toBeNull();
  expect(createSupabaseServerClient).not.toHaveBeenCalled();
  expect(loadCategories).not.toHaveBeenCalled();
});

it('returns not found for a well-formed ID with no RLS-visible row', async () => {
  maybeSingle.mockResolvedValue({ data: null, error: null, status: 200 });
  await expect(getIncomeDetail(id)).resolves.toBeNull();
  expect(from).toHaveBeenCalledExactlyOnceWith('incomes_decimal');
  expect(maybeSingle).toHaveBeenCalledOnce();
});

it.each([
  [401, 'PT401', 'SESSION_INVALID', 'session-invalid'],
  [403, 'PT403', 'LEGAL_ACCEPTANCE_REQUIRED', 'legal-acceptance-required'],
  [403, '42501', 'permission denied', undefined],
  [503, 'PGRST000', 'Database unavailable', undefined],
])(
  'propagates Data API status %i (%s)',
  async (status, code, message, reason) => {
    const cause = { code, message };
    maybeSingle.mockResolvedValue({ data: null, error: cause, status });
    await expect(getIncomeDetail(id)).rejects.toMatchObject(
      reason ? { name: 'DataAuthorizationError', reason, cause } : { cause },
    );
  },
);

it('propagates a failed detail transport', async () => {
  const error = new TypeError('fetch failed');
  maybeSingle.mockRejectedValue(error);
  await expect(getIncomeDetail(id)).rejects.toBe(error);
});

const persistedIncome = {
  id,
  user_id: id,
  request_id: id,
  category_id: null,
  title: 'Ingreso persistido',
  description: null,
  amount: '50.00',
  is_recurring: false,
  recurring_frequency: null,
  parent_recurring_id: null,
  scheduled_date: today,
  last_generated_at: null,
  generated_through: null,
  state: 'pending',
  received_at: null,
  received_business_date: null,
  created_at: `${today}T12:00:00Z`,
  updated_at: `${today}T12:00:00Z`,
  generated_period: null,
  recurrence_ended_at: null,
  edit_revision: '1',
  recurrence_anchor: null,
};

async function renderIncomes() {
  return renderToStaticMarkup(
    await IncomesPage({ searchParams: Promise.resolve({ state: 'pending' }) }),
  );
}

it('keeps records and totals visible during maintenance failure and clears the notice on recovery', async () => {
  const reportError = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    rpc
      .mockResolvedValueOnce({ error: { code: 'P0001' } })
      .mockResolvedValueOnce({
        data: {
          today,
          summary: {
            received_this_month: '0.00',
            pending_amount: '50.00',
            overdue_amount: '0.00',
            pending_count: 1,
            overdue_count: 0,
          },
          total_count: 1,
          filtered_count: 1,
          page: 1,
          page_size: 25,
          rows: [
            {
              id,
              title: persistedIncome.title,
              amount: persistedIncome.amount,
              scheduled_date: today,
              state: 'pending',
              is_recurring: false,
              frequency: null,
              category_name: null,
            },
          ],
        },
        error: null,
      });

    const fallback = await renderIncomes();
    expect(fallback).toContain('No pudimos confirmar la actualización');
    expect(fallback).toContain('Reintentar actualización');
    expect(fallback).toContain('Ingreso persistido');
    expect(fallback).toContain('Resumen de ingresos');
    expect(fallback).toContain('pueden faltar ocurrencias');

    rpc.mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({
      data: {
        today,
        summary: {
          received_this_month: '0.00',
          pending_amount: '50.00',
          overdue_amount: '0.00',
          pending_count: 1,
          overdue_count: 0,
        },
        total_count: 1,
        filtered_count: 1,
        page: 1,
        page_size: 25,
        rows: [
          {
            id,
            title: persistedIncome.title,
            amount: persistedIncome.amount,
            scheduled_date: today,
            state: 'pending',
            is_recurring: false,
            frequency: null,
            category_name: null,
          },
        ],
      },
      error: null,
    });

    const recovered = await renderIncomes();
    expect(recovered).not.toContain('No pudimos confirmar la actualización');
    expect(recovered).toContain('Ingreso persistido');
    expect(recovered).toContain('Resumen de ingresos');
  } finally {
    reportError.mockRestore();
  }
});

it.each([
  [401, 'PT401', 'SESSION_INVALID', 'session-invalid'],
  [403, 'PT403', 'LEGAL_ACCEPTANCE_REQUIRED', 'legal-acceptance-required'],
])(
  'rejects maintenance authorization status %i before reading the snapshot',
  async (status, code, message, reason) => {
    const cause = { code, message };
    rpc.mockResolvedValue({ data: null, error: cause, status });
    await expect(renderIncomes()).rejects.toMatchObject({
      name: 'DataAuthorizationError',
      reason,
      cause,
    });
    expect(rpc).toHaveBeenCalledExactlyOnceWith('refresh_my_financial_state');
  },
);
