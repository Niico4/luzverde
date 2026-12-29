import 'server-only';

import { endOfMonth, startOfMonth } from '@/lib/dates';
import { readResult } from '@/lib/supabase/read-result';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  getAllCategories,
  getCategoryOptions,
  loadCategories,
} from '@/modules/categories/queries';
import { withCategory } from '@/modules/categories/with-category';

import type { AgendaWeekResponse } from './agenda-contracts';
import { ensureFreshFinancialState } from './maintenance';
import {
  buildIncomeItems,
  buildObligations,
  computeOverviewMetrics,
  sumReceivedIncomes,
} from './metrics';
import {
  financeOverviewSchema,
  financeSnapshotSchema,
  incomeListSnapshotSchema,
  incomeRowSchema,
  incomeSnapshotSchema,
} from './read-contracts';
import { mapFinanceRows } from './snapshot-rows';
import type { IncomeWithCategory } from './types';
import { serializeAgendaWeek, weeklyAgenda } from './weekly-agenda';

export async function getFinanceOverview() {
  const maintenanceStatus = await ensureFreshFinancialState();

  const supabase = await createSupabaseServerClient();

  const result = await supabase.rpc('get_finance_overview_snapshot');

  const { registered, ...rows } = financeOverviewSchema.parse(
    readResult(result, 'cargar el panorama financiero'),
  );

  const monthStart = startOfMonth(rows.today);
  const monthEnd = endOfMonth(rows.today);

  return {
    ...rows,
    monthEnd,
    maintenanceStatus,
    metrics: computeOverviewMetrics(
      {
        ...rows,
        monthStart,
        monthEnd,
      },
      registered,
    ),
  };
}

export async function getAgendaWeek(
  monday: string,
): Promise<AgendaWeekResponse> {
  const maintenanceStatus = await ensureFreshFinancialState();

  const supabase = await createSupabaseServerClient();

  const result = await supabase.rpc('get_agenda_week_snapshot', {
    p_week_start: monday,
  });

  const snapshot = financeSnapshotSchema.parse(
    readResult(result, 'cargar la agenda semanal'),
  );

  const rows = mapFinanceRows(snapshot);

  const upcomingObligations = buildObligations(
    rows.installments,
    rows.credits,
    rows.accounts,
    rows.today,
  );

  const week = serializeAgendaWeek(
    weeklyAgenda(
      {
        ...rows,
        metrics: { upcomingObligations },
      },
      monday,
    ),
  );

  return {
    week,
    maintenanceStatus,
  };
}

export async function getIncomeSnapshot() {
  const maintenanceStatus = await ensureFreshFinancialState();

  const supabase = await createSupabaseServerClient();

  const result = await supabase.rpc('get_income_snapshot');

  const {
    today,
    categories,
    incomes: rows,
  } = incomeSnapshotSchema.parse(readResult(result, 'cargar los ingresos'));

  const categoryMap = new Map(
    categories.map((category) => [category.id, category]),
  );

  const incomes = rows.map((row) => withCategory(row, categoryMap));

  return {
    maintenanceStatus,
    today,
    incomes: buildIncomeItems(incomes).reverse(),
    receivedThisMonth: sumReceivedIncomes(
      incomes,
      startOfMonth(today),
      today,
    ).toFixed(2),
  };
}

export async function getIncomeListSnapshot(
  state: 'all' | 'pending' | 'received',
  type: 'all' | 'single' | 'recurring',
  page: number,
) {
  const maintenanceStatus = await ensureFreshFinancialState();
  const supabase = await createSupabaseServerClient();
  const result = await supabase.rpc('get_income_list_snapshot', {
    p_state: state,
    p_type: type,
    p_page: page,
    p_page_size: 25,
  });
  return {
    ...incomeListSnapshotSchema.parse(
      readResult(result, 'cargar los ingresos'),
    ),
    maintenanceStatus,
  };
}

export async function getIncomeDetail(
  incomeId: string,
): Promise<IncomeWithCategory | null> {
  if (!incomeRowSchema.shape.id.safeParse(incomeId).success) return null;

  const supabase = await createSupabaseServerClient();

  const [categories, income] = await Promise.all([
    loadCategories(supabase),
    readIncome(supabase, incomeId),
  ]);

  return income ? withCategory(income, categories) : null;
}

type ServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

async function readIncome(supabase: ServerClient, incomeId: string) {
  const result = await supabase
    .from('incomes_decimal')
    .select('*')
    .eq('id', incomeId)
    .maybeSingle();

  return incomeRowSchema
    .nullable()
    .parse(readResult(result, 'cargar el ingreso'));
}

export async function getIncomeForEdit(incomeId: string) {
  if (!incomeRowSchema.shape.id.safeParse(incomeId).success) return null;

  const supabase = await createSupabaseServerClient();
  const [categories, income] = await Promise.all([
    getAllCategories(),
    readIncome(supabase, incomeId),
  ]);

  if (!income) return null;

  const categoryOptions = await getCategoryOptions(
    'INCOME',
    income.category_id,
    categories,
  );

  return {
    income: withCategory(
      income,
      new Map(categories.map((category) => [category.id, category])),
    ),
    categoryOptions,
  };
}
