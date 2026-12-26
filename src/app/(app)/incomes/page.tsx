import type { Metadata } from 'next';

import { MaintenanceNotice } from '@/app/(app)/dashboard/_components/maintenance-notice';
import { sumMoney } from '@/lib/money';
import { getIncomeSnapshot } from '@/modules/finance/queries';
import {
  type IncomeSearchParams,
  incomeFilters,
} from '@/modules/incomes/filters';

import { IncomeHeader } from './_components/incomes-header';
import { IncomeList } from './_components/incomes-list';
import { IncomeSummary } from './_components/incomes-summary';

export const metadata: Metadata = {
  title: 'Ingresos',
};

interface IncomesPageProps {
  searchParams: Promise<IncomeSearchParams>;
}

export default async function IncomesPage({ searchParams }: IncomesPageProps) {
  const [params, snapshot] = await Promise.all([
    searchParams,
    getIncomeSnapshot(),
  ]);

  const filters = incomeFilters(params);
  const { state, type } = filters;

  const pendingIncomes = snapshot.incomes.filter(
    (income) => income.state === 'pending',
  );

  const overdueIncomes = pendingIncomes.filter(
    (income) => income.scheduledDate < snapshot.today,
  );

  const pendingAmount = sumMoney(pendingIncomes, (income) => income.amount);

  const overdueAmount = sumMoney(overdueIncomes, (income) => income.amount);

  const incomes = snapshot.incomes
    .filter(
      (income) =>
        (state === 'all' || income.state === state) &&
        (type === 'all' || income.isRecurring === (type === 'recurring')),
    )
    .sort((a, b) => {
      const aReceived = a.state === 'received';
      const bReceived = b.state === 'received';

      if (aReceived !== bReceived) {
        return aReceived ? 1 : -1;
      }

      return aReceived
        ? b.scheduledDate.localeCompare(a.scheduledDate)
        : a.scheduledDate.localeCompare(b.scheduledDate);
    });

  return (
    <div className="@container flex min-w-0 flex-col gap-6 pb-6">
      <IncomeHeader />

      <MaintenanceNotice
        status={snapshot.maintenanceStatus}
        description="Puedes consultar los ingresos ya guardados. Los totales por recibir y atrasados se calculan con los registros disponibles: pueden faltar ocurrencias de ingresos recurrentes."
      />

      <IncomeSummary
        receivedAmount={snapshot.receivedThisMonth.toString()}
        pendingAmount={pendingAmount.toString()}
        overdueAmount={overdueAmount.toString()}
        pendingCount={pendingIncomes.length}
        overdueCount={overdueIncomes.length}
      />

      <IncomeList
        incomes={incomes}
        totalCount={snapshot.incomes.length}
        today={snapshot.today}
        filters={filters}
      />
    </div>
  );
}
