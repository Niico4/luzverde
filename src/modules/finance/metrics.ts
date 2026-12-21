import { compareISODate, daysBetween } from '@/lib/dates';
import { money, roundMoney, sumMoney } from '@/lib/money';

import type { FinanceOverviewRows } from './read-contracts';
import type {
  AccountWithCategory,
  CategoryDistribution,
  CreditWithCategory,
  IncomeItem,
  IncomeWithCategory,
  InstallmentRow,
  ObligationItem,
  PaymentWithAccount,
} from './types';

const DISTRIBUTION_COLORS = [
  '#005345',
  '#17C3A5',
  '#2D9CDB',
  '#F4B740',
  '#8B5CF6',
  '#EF3340',
  '#6F727A',
];

export type FinanceMetricsInput = {
  today: string;
  monthStart: string;
  monthEnd: string;
  credits: CreditWithCategory[];
  installments: InstallmentRow[];
  accounts: AccountWithCategory[];
  incomes: IncomeWithCategory[];
  payments: PaymentWithAccount[];
};

export type FinanceMetrics = {
  availableToday: string;
  realInflow: string;
  realOutflow: string;
  projectedMonth: string;
  monthInflow: string;
  monthOutflow: string;
  payablePending: string;
  receivablePending: string;
  overdueAmount: string;
  overdueCount: number;
  paidThisMonth: string;
  receivedThisMonth: string;
  totalInflowThisMonth: string;
  upcomingObligations: ObligationItem[];
  upcomingIncomes: IncomeItem[];
  distribution: CategoryDistribution[];
  activeCredits: number;
  openAccounts: number;
};

type OverviewMetricsInput = FinanceOverviewRows & {
  monthStart: string;
  monthEnd: string;
};

export type RegisteredTotals = { inflow: string; outflow: string };

function isOpenInstallment(state: string) {
  return state === 'pending' || state === 'overdue';
}

export function obligationState(
  dueDate: string,
  today: string,
): ObligationItem['state'] {
  if (compareISODate(dueDate, today) < 0) return 'overdue';
  if (dueDate === today) return 'today';
  const days = daysBetween(today, dueDate);
  return days <= 7 ? 'soon' : 'pending';
}

export function buildObligations(
  installments: FinanceOverviewRows['installments'],
  credits: FinanceOverviewRows['credits'],
  accounts: FinanceOverviewRows['accounts'],
  today: string,
): ObligationItem[] {
  const creditMap = new Map(credits.map((credit) => [credit.id, credit]));

  const fromInstallments: ObligationItem[] = installments
    .filter((installment) => isOpenInstallment(installment.state))
    .flatMap((installment) => {
      const credit = creditMap.get(installment.credit_id);
      if (credit?.state !== 'active') return [];
      return [
        {
          kind: 'installment' as const,
          id: installment.id,
          href: `/credits/${credit.id}`,
          title: credit.title,
          context: credit.creditor_name || 'Cuota de crédito',
          amount: installment.total_amount,
          dueDate: installment.due_date,
          direction: 'OUTFLOW' as const,
          state: obligationState(installment.due_date, today),
          installmentNumber: installment.installment_number,
          installmentCount: credit.installment_count,
          categoryName: credit.category?.name ?? null,
        },
      ];
    });

  const fromAccounts: ObligationItem[] = accounts
    .filter(
      (account) =>
        account.state !== 'paid' && money(account.remaining_balance).gt(0),
    )
    .map((account) => ({
      kind: 'account' as const,
      id: account.id,
      href: `/accounts/${account.id}`,
      title: account.title,
      context:
        account.type === 'ACCOUNT_RECEIVABLE'
          ? 'Cuenta por cobrar'
          : account.counterparty_name || 'Cuenta por pagar',
      amount: account.remaining_balance,
      dueDate: account.due_date,
      direction:
        account.type === 'ACCOUNT_RECEIVABLE'
          ? ('INFLOW' as const)
          : ('OUTFLOW' as const),
      state: obligationState(account.due_date, today),
      categoryName: account.category?.name ?? null,
    }));

  return [...fromInstallments, ...fromAccounts].sort((a, b) => {
    if (a.direction !== b.direction) return a.direction === 'OUTFLOW' ? -1 : 1;
    return compareISODate(a.dueDate, b.dueDate);
  });
}

export function buildIncomeItems(incomes: IncomeWithCategory[]): IncomeItem[] {
  return incomes
    .map((income) => ({
      id: income.id,
      title: income.title,
      amount: income.amount,
      scheduledDate: income.scheduled_date,
      state:
        income.state === 'received'
          ? ('received' as const)
          : ('pending' as const),
      isRecurring:
        income.is_recurring ||
        income.generated_period !== null ||
        income.recurrence_anchor !== null,
      isSeriesRoot: income.is_recurring && income.parent_recurring_id === null,
      frequency: income.recurring_frequency,
      categoryName: income.category?.name ?? null,
    }))
    .sort((a, b) => compareISODate(a.scheduledDate, b.scheduledDate));
}

export function sumReceivedIncomes(
  incomes: IncomeWithCategory[],
  start: string,
  end: string,
) {
  return sumMoney(
    incomes.filter((income) => {
      const date = income.received_business_date ?? income.scheduled_date;
      return income.state === 'received' && date >= start && date <= end;
    }),
    (income) => income.amount,
  );
}

function sumRegisteredMovements(input: OverviewMetricsInput): RegisteredTotals {
  const { today, incomes, payments } = input;
  const inflow = sumMoney(
    incomes.filter(
      (income) =>
        income.state === 'received' &&
        (income.received_business_date ?? income.scheduled_date) <= today,
    ),
    (income) => income.amount,
  ).plus(
    sumMoney(
      payments.filter(
        (payment) =>
          payment.account_type === 'ACCOUNT_RECEIVABLE' &&
          payment.business_date <= today,
      ),
      (payment) => payment.amount,
    ),
  );
  const outflow = sumMoney(
    payments.filter(
      (payment) =>
        payment.business_date <= today &&
        (payment.account_type === null ||
          payment.account_type === 'ACCOUNT_PAYABLE'),
    ),
    (payment) => payment.amount,
  );
  return { inflow: inflow.toFixed(2), outflow: outflow.toFixed(2) };
}

export function computeObligationMetrics(
  input: Pick<
    FinanceOverviewRows,
    'today' | 'credits' | 'accounts' | 'installments'
  >,
) {
  const activeCredits = input.credits.filter(
    (credit) => credit.state === 'active',
  );
  const activeCreditIds = new Set(activeCredits.map((credit) => credit.id));
  const openAccounts = input.accounts.filter(
    (account) =>
      account.state !== 'paid' && money(account.remaining_balance).gt(0),
  );

  const obligations = buildObligations(
    input.installments,
    input.credits,
    input.accounts,
    input.today,
  );
  const pendingInstallments = input.installments.filter(
    (installment) =>
      isOpenInstallment(installment.state) &&
      activeCreditIds.has(installment.credit_id),
  );

  const payablePending = money(
    sumMoney(pendingInstallments, (installment) => installment.total_amount),
  ).plus(
    sumMoney(
      openAccounts.filter((account) => account.type === 'ACCOUNT_PAYABLE'),
      (account) => account.remaining_balance,
    ),
  );
  const receivablePending = sumMoney(
    openAccounts.filter((account) => account.type === 'ACCOUNT_RECEIVABLE'),
    (account) => account.remaining_balance,
  );
  const overdueObligations = obligations.filter(
    (obligation) =>
      obligation.direction === 'OUTFLOW' && obligation.state === 'overdue',
  );

  return {
    activeCredits,
    openAccounts,
    pendingInstallments,
    upcomingObligations: obligations,
    payablePending: roundMoney(payablePending).toFixed(2),
    receivablePending: roundMoney(receivablePending).toFixed(2),
    overdueAmount: roundMoney(
      sumMoney(overdueObligations, (item) => item.amount),
    ).toFixed(2),
    overdueCount: overdueObligations.length,
    overdueReceivable: sumMoney(
      obligations.filter(
        (obligation) =>
          obligation.direction === 'INFLOW' && obligation.state === 'overdue',
      ),
      (obligation) => obligation.amount,
    ).toFixed(2),
  };
}

export function computeOverviewMetrics(
  input: OverviewMetricsInput,
  registered: RegisteredTotals,
) {
  const { monthStart, monthEnd } = input;
  const {
    activeCredits,
    openAccounts,
    pendingInstallments,
    upcomingObligations: obligations,
    payablePending,
    receivablePending,
    overdueAmount,
    overdueCount,
  } = computeObligationMetrics(input);

  const payableInstallments = pendingInstallments.filter(
    (installment) =>
      installment.due_date >= monthStart && installment.due_date <= monthEnd,
  );
  const payableAccounts = openAccounts.filter(
    (account) =>
      account.type === 'ACCOUNT_PAYABLE' &&
      account.due_date >= monthStart &&
      account.due_date <= monthEnd,
  );
  const receivableAccounts = openAccounts.filter(
    (account) =>
      account.type === 'ACCOUNT_RECEIVABLE' &&
      account.due_date >= monthStart &&
      account.due_date <= monthEnd,
  );
  const monthIncomesPending = input.incomes.filter(
    (income) =>
      income.state === 'pending' &&
      income.scheduled_date >= monthStart &&
      income.scheduled_date <= monthEnd,
  );

  const monthOutflow = sumMoney(
    [
      ...payableInstallments.map((installment) => installment.total_amount),
      ...payableAccounts.map((account) => account.remaining_balance),
    ],
    (value) => value,
  );
  const monthInflow = sumMoney(
    [
      ...monthIncomesPending.map((income) => income.amount),
      ...receivableAccounts.map((account) => account.remaining_balance),
    ],
    (value) => value,
  );

  const distributionTotals = new Map<string, ReturnType<typeof money>>();
  for (const obligation of obligations) {
    if (obligation.direction !== 'OUTFLOW') continue;
    const key = obligation.categoryName || 'Sin categoría';
    distributionTotals.set(
      key,
      money(distributionTotals.get(key)).plus(obligation.amount),
    );
  }
  const distributionTotal = sumMoney(
    [...distributionTotals.values()],
    (value) => value,
  );
  const distribution = Array.from(distributionTotals.entries())
    .sort((a, b) => b[1].comparedTo(a[1]))
    .map(([name, amount], index) => ({
      name,
      amount: roundMoney(amount).toFixed(2),
      share: distributionTotal.gt(0)
        ? amount.div(distributionTotal).mul(100).round().toNumber()
        : 0,
      color:
        DISTRIBUTION_COLORS[index % DISTRIBUTION_COLORS.length] ?? '#005345',
    }));

  return {
    availableToday: roundMoney(
      money(registered.inflow).minus(registered.outflow),
    ).toFixed(2),
    realInflow: roundMoney(registered.inflow).toFixed(2),
    realOutflow: roundMoney(registered.outflow).toFixed(2),
    projectedMonth: roundMoney(monthInflow.minus(monthOutflow)).toFixed(2),
    monthInflow: roundMoney(monthInflow).toFixed(2),
    monthOutflow: roundMoney(monthOutflow).toFixed(2),
    payablePending,
    receivablePending,
    overdueAmount,
    overdueCount,
    upcomingObligations: obligations,
    distribution,
    activeCredits: activeCredits.length,
    openAccounts: openAccounts.length,
  };
}

export function computeFinanceMetrics(
  input: FinanceMetricsInput,
): FinanceMetrics {
  const { today, monthStart, monthEnd } = input;
  const inMonthToDate = (date: string) =>
    date >= monthStart && date <= monthEnd && date <= today;
  const monthlyPayments = input.payments.filter((payment) =>
    inMonthToDate(payment.business_date),
  );
  const receivedThisMonth = sumReceivedIncomes(
    input.incomes,
    monthStart,
    compareISODate(today, monthEnd) < 0 ? today : monthEnd,
  );
  const collectedThisMonth = sumMoney(
    monthlyPayments.filter(
      (payment) => payment.account_type === 'ACCOUNT_RECEIVABLE',
    ),
    (payment) => payment.amount,
  );

  return {
    ...computeOverviewMetrics(input, sumRegisteredMovements(input)),
    paidThisMonth: roundMoney(
      sumMoney(
        monthlyPayments.filter(
          (payment) =>
            payment.account_type === null ||
            payment.account_type === 'ACCOUNT_PAYABLE',
        ),
        (payment) => payment.amount,
      ),
    ).toFixed(2),
    receivedThisMonth: roundMoney(receivedThisMonth).toFixed(2),
    totalInflowThisMonth: roundMoney(
      receivedThisMonth.plus(collectedThisMonth),
    ).toFixed(2),
    upcomingIncomes: buildIncomeItems(input.incomes),
  };
}
