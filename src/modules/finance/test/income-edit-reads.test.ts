import { beforeEach, expect, it, vi } from 'vitest';

import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getAllCategories, loadCategories } from '@/modules/categories/queries';
import type { CategoryWithHidden } from '@/modules/categories/schema';

import { getIncomeDetail, getIncomeForEdit } from '../queries';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(),
}));
vi.mock('@/modules/categories/queries', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/modules/categories/queries')>()),
  getAllCategories: vi.fn(),
  loadCategories: vi.fn(),
}));

const id = '123e4567-e89b-42d3-a456-426614174000';
const categoryId = '123e4567-e89b-42d3-a456-426614174001';
const otherId = '123e4567-e89b-42d3-a456-426614174002';
const creditId = '123e4567-e89b-42d3-a456-426614174003';
const instant = '2026-12-28T12:00:00Z';

const categories: CategoryWithHidden[] = [
  {
    id: otherId,
    user_id: id,
    name: 'A oculta',
    entity_scope: 'INCOME',
    is_system: false,
    hidden: true,
    created_at: instant,
    updated_at: instant,
  },
  {
    id: categoryId,
    user_id: id,
    name: 'B actual oculta',
    entity_scope: 'INCOME',
    is_system: false,
    hidden: true,
    created_at: instant,
    updated_at: instant,
  },
  {
    id: creditId,
    user_id: id,
    name: 'Crédito',
    entity_scope: 'CREDIT',
    is_system: false,
    hidden: false,
    created_at: instant,
    updated_at: instant,
  },
];

const income = {
  id,
  user_id: id,
  category_id: categoryId,
  request_id: id,
  title: 'Ingreso',
  description: null,
  amount: '50.00',
  is_recurring: false,
  recurring_frequency: null,
  parent_recurring_id: null,
  scheduled_date: '2026-12-28',
  last_generated_at: null,
  generated_through: null,
  state: 'pending',
  received_at: null,
  received_business_date: null,
  created_at: instant,
  updated_at: instant,
  generated_period: null,
  recurrence_ended_at: null,
  recurrence_anchor: null,
  edit_revision: '1',
};

const maybeSingle = vi.fn();
const from = vi.fn(() => ({
  select: () => ({ eq: () => ({ maybeSingle }) }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  const currentCategory = categories.find(({ id }) => id === categoryId);
  if (!currentCategory) throw new Error('Missing category fixture');

  vi.mocked(createSupabaseServerClient).mockResolvedValue({
    from,
  } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
  vi.mocked(getAllCategories).mockResolvedValue(categories);
  vi.mocked(loadCategories).mockResolvedValue(
    new Map([[categoryId, currentCategory]]),
  );
  maybeSingle.mockResolvedValue({ data: income, error: null, status: 200 });
});

it('shares one ordered category read for edit, including the hidden current category', async () => {
  const detail = await getIncomeForEdit(id);

  expect(detail?.income.category?.name).toBe('B actual oculta');
  expect(detail?.categoryOptions.map(({ id }) => id)).toEqual([categoryId]);
  expect(getAllCategories).toHaveBeenCalledOnce();
  expect(loadCategories).not.toHaveBeenCalled();
  expect(from).toHaveBeenCalledExactlyOnceWith('incomes_decimal');
});

it('does not change the ordinary income detail read', async () => {
  const detail = await getIncomeDetail(id);

  expect(detail?.category?.name).toBe('B actual oculta');
  expect(loadCategories).toHaveBeenCalledOnce();
  expect(getAllCategories).not.toHaveBeenCalled();
});

it('does not read categories or an income for an invalid edit id', async () => {
  await expect(getIncomeForEdit('invalid')).resolves.toBeNull();
  expect(getAllCategories).not.toHaveBeenCalled();
  expect(from).not.toHaveBeenCalled();
});

it('preserves the not-found and query-error behavior', async () => {
  maybeSingle.mockResolvedValueOnce({ data: null, error: null, status: 200 });
  await expect(getIncomeForEdit(id)).resolves.toBeNull();
  expect(getAllCategories).toHaveBeenCalledOnce();

  maybeSingle.mockResolvedValueOnce({
    data: null,
    error: { code: '42501', message: 'permission denied' },
    status: 403,
  });
  await expect(getIncomeForEdit(id)).rejects.toMatchObject({
    cause: { code: '42501' },
  });
  expect(getAllCategories).toHaveBeenCalledTimes(2);
});
