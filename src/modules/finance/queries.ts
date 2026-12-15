import 'server-only';

import { getCategoryOptions } from '@/app/(app)/settings/categories/queries';
import type { CategoryWithHidden } from '@/app/(app)/settings/categories/schema';
import { endOfMonth, startOfMonth } from '@/lib/dates';
import { measureServerOperation } from '@/lib/performance-request';
import { readResult } from '@/lib/supabase/read-result';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import type { AgendaWeekResponse } from './agenda-contracts';
import { ensureFreshFinancialState } from './maintenance';
import type { MaintenanceStatus } from './maintenance-contracts';
import {
  buildIncomeItems,
  buildObligations,
  computeFinanceMetrics,
  computeOverviewMetrics,
  type FinanceMetrics,
  sumReceivedIncomes,
} from './metrics';
import {
  accountRowSchema,
  categoryRefSchema,
  creditRowSchema,
  financeOverviewSchema,
  financeSnapshotSchema,
  incomeRowSchema,
  incomeSnapshotSchema,
  installmentRowSchema,
  paymentRowSchema,
  rescheduleRowSchema,
  settlementQuoteSchema,
} from './read-contracts';
import type {
  AccountWithCategory,
  CategoryRef,
  CreditWithCategory,
  IncomeWithCategory,
  InstallmentRow,
  PaymentWithAccount,
  ReschedulingRow,
} from './types';
import { serializeAgendaWeek, weeklyAgenda } from './weekly-agenda';

type ServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

const CATEGORY_FIELDS = 'id,name,entity_scope,is_system,user_id';

async function loadCategories(
  supabase: ServerClient,
): Promise<Map<string, CategoryRef>> {
  const result = await supabase.from('categories').select(CATEGORY_FIELDS);

  const categories = categoryRefSchema
    .array()
    .parse(readResult(result, 'cargar las categorías'));

  return new Map(
    categories.map((category: CategoryRef) => [category.id, category]),
  );
}

function withCategory<T extends { category_id: string | null }>(
  row: T,
  categories: Map<string, CategoryRef>,
): T & { category: CategoryRef | null } {
  return {
    ...row,
    category: row.category_id
      ? (categories.get(row.category_id) ?? null)
      : null,
  };
}

export type FinanceSnapshot = {
  maintenanceStatus: MaintenanceStatus;
  today: string;
  monthStart: string;
  monthEnd: string;
  credits: CreditWithCategory[];
  installments: InstallmentRow[];
  accounts: AccountWithCategory[];
  incomes: IncomeWithCategory[];
  payments: PaymentWithAccount[];
  metrics: FinanceMetrics;
};

type FinanceRows = ReturnType<typeof financeSnapshotSchema.parse>;

function mapFinanceRows(snapshot: FinanceRows) {
  const {
    today,
    credits: creditRows,
    installments,
    accounts: accountRows,
    incomes: incomeRows,
    payments: paymentRows,
  } = snapshot;

  const categories = new Map(
    snapshot.categories.map((category) => [category.id, category]),
  );

  const credits = creditRows.map((row) => withCategory(row, categories));

  const accounts = accountRows.map((row) => withCategory(row, categories));

  const incomes = incomeRows.map((row) => withCategory(row, categories));

  const creditsById = new Map(credits.map((credit) => [credit.id, credit]));

  const accountsById = new Map(
    accounts.map((account) => [account.id, account]),
  );

  const installmentsById = new Map(
    installments.map((installment) => [installment.id, installment]),
  );

  const payments: PaymentWithAccount[] = paymentRows.map((payment) => {
    const account = payment.simple_account_id
      ? accountsById.get(payment.simple_account_id)
      : undefined;

    const installment = payment.installment_id
      ? installmentsById.get(payment.installment_id)
      : undefined;

    const credit = payment.credit_id
      ? creditsById.get(payment.credit_id)
      : installment
        ? creditsById.get(installment.credit_id)
        : undefined;

    return {
      ...payment,
      account_type: account?.type ?? null,
      account_title: account?.title ?? null,
      credit_title: credit?.title ?? null,
    };
  });

  return {
    today,
    credits,
    installments,
    accounts,
    incomes,
    payments,
  };
}

export async function getFinanceSnapshot(): Promise<FinanceSnapshot> {
  const maintenanceStatus = await ensureFreshFinancialState();

  const supabase = await createSupabaseServerClient();

  const result = await measureServerOperation('finance.obligations.query', () =>
    supabase.rpc('get_finance_snapshot'),
  );

  const snapshot = financeSnapshotSchema.parse(
    readResult(result, 'cargar los datos financieros'),
  );

  const rows = mapFinanceRows(snapshot);

  const monthStart = startOfMonth(rows.today);
  const monthEnd = endOfMonth(rows.today);

  return {
    ...rows,
    maintenanceStatus,
    monthStart,
    monthEnd,
    metrics: computeFinanceMetrics({
      ...rows,
      monthStart,
      monthEnd,
    }),
  };
}

export async function getFinanceOverview() {
  const maintenanceStatus = await ensureFreshFinancialState();

  const supabase = await createSupabaseServerClient();

  const result = await measureServerOperation('finance.dashboard.query', () =>
    supabase.rpc('get_finance_overview_snapshot'),
  );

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

  const result = await measureServerOperation('finance.agenda.query', () =>
    supabase.rpc('get_agenda_week_snapshot', { p_week_start: monday }),
  );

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

  const result = await measureServerOperation('finance.incomes.query', () =>
    supabase.rpc('get_income_snapshot'),
  );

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

export type CreditDetail = {
  credit: CreditWithCategory;
  installments: InstallmentRow[];
  payments: PaymentWithAccount[];
  categoryOptions: CategoryWithHidden[];
  settlementQuote: {
    principal_remaining: string | null;
    contractual_remaining: string;
  };
};

export async function getCreditDetail(
  creditId: string,
): Promise<CreditDetail | null> {
  const supabase = await createSupabaseServerClient();

  const [categories, creditResult, installmentsResult, quoteResult] =
    await Promise.all([
      loadCategories(supabase),

      supabase
        .from('credits_decimal')
        .select('*')
        .eq('id', creditId)
        .maybeSingle(),

      supabase
        .from('installments_decimal')
        .select('*')
        .eq('credit_id', creditId)
        .order('installment_number', { ascending: true }),

      supabase
        .rpc('get_credit_settlement_quote', {
          p_credit_id: creditId,
        })
        .single(),
    ]);

  const creditRow = creditRowSchema
    .nullable()
    .parse(readResult(creditResult, 'cargar el crédito'));

  const installments = installmentRowSchema
    .array()
    .parse(readResult(installmentsResult, 'cargar las cuotas'));

  const settlementQuote = settlementQuoteSchema.parse(
    readResult(quoteResult, 'calcular la liquidación'),
  );

  if (!creditRow) return null;

  const installmentIds = installments.map((installment) => installment.id);

  const [installmentPayments, settlementPayments, categoryOptions] =
    await Promise.all([
      installmentIds.length > 0
        ? supabase
            .from('payments_decimal')
            .select('*')
            .in('installment_id', installmentIds)
            .order('business_date', { ascending: false })
        : Promise.resolve({ data: [], error: null }),

      supabase
        .from('payments_decimal')
        .select('*')
        .eq('credit_id', creditId)
        .order('business_date', { ascending: false }),

      getCategoryOptions('CREDIT', creditRow.category_id),
    ]);

  const allPayments = [
    ...paymentRowSchema
      .array()
      .parse(readResult(installmentPayments, 'cargar los pagos de cuotas')),

    ...paymentRowSchema
      .array()
      .parse(readResult(settlementPayments, 'cargar los pagos de liquidación')),
  ].sort((a, b) => (a.business_date < b.business_date ? 1 : -1));

  return {
    credit: withCategory(creditRow, categories),
    settlementQuote,
    installments,
    payments: allPayments.map((payment) => ({
      ...payment,
      account_type: null,
      account_title: null,
      credit_title: creditRow.title,
    })),
    categoryOptions,
  };
}

export type AccountDetail = {
  account: AccountWithCategory;
  payments: PaymentWithAccount[];
  reschedules: ReschedulingRow[];
  categoryOptions: CategoryWithHidden[];
};

export async function getAccountDetail(
  accountId: string,
): Promise<AccountDetail | null> {
  const supabase = await createSupabaseServerClient();

  const [categories, accountResult, paymentsResult, reschedulesResult] =
    await Promise.all([
      loadCategories(supabase),

      supabase
        .from('simple_accounts_decimal')
        .select('*')
        .eq('id', accountId)
        .maybeSingle(),

      supabase
        .from('payments_decimal')
        .select('*')
        .eq('simple_account_id', accountId)
        .order('business_date', { ascending: false }),

      supabase
        .from('rescheduling_records')
        .select('*')
        .eq('simple_account_id', accountId)
        .order('created_at', { ascending: false }),
    ]);

  const account = accountRowSchema
    .nullable()
    .parse(readResult(accountResult, 'cargar la cuenta'));

  const payments = paymentRowSchema
    .array()
    .parse(readResult(paymentsResult, 'cargar los pagos de la cuenta'));

  const reschedules = rescheduleRowSchema
    .array()
    .parse(readResult(reschedulesResult, 'cargar las reprogramaciones'));

  if (!account) return null;

  return {
    account: withCategory(account, categories),
    payments: payments.map((payment) => ({
      ...payment,
      account_type: account.type,
      account_title: account.title,
      credit_title: null,
    })),
    reschedules,
    categoryOptions: await getCategoryOptions(
      'SIMPLE_ACCOUNT',
      account.category_id,
    ),
  };
}

export async function getIncomeDetail(
  incomeId: string,
): Promise<IncomeWithCategory | null> {
  const supabase = await createSupabaseServerClient();

  const [categories, incomeResult] = await Promise.all([
    loadCategories(supabase),

    supabase
      .from('incomes_decimal')
      .select('*')
      .eq('id', incomeId)
      .maybeSingle(),
  ]);

  const income = incomeRowSchema
    .nullable()
    .parse(readResult(incomeResult, 'cargar el ingreso'));

  return income ? withCategory(income, categories) : null;
}
