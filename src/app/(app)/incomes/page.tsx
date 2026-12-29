import type { Metadata, Route } from 'next';
import { redirect } from 'next/navigation';

import { MaintenanceNotice } from '@/app/(app)/dashboard/_components/maintenance-notice';
import { getIncomeListSnapshot } from '@/modules/finance/queries';
import {
  type IncomeSearchParams,
  incomeFilters,
  incomeHref,
  incomePage,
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
  const params = await searchParams;
  const filters = incomeFilters(params);
  const { state, type } = filters;
  const requestedPage = incomePage(params.page);
  const snapshot = await getIncomeListSnapshot(state, type, requestedPage);
  const lastPage = Math.max(1, Math.ceil(snapshot.filtered_count / 25));
  if (requestedPage > lastPage) {
    redirect(incomeHref(state, type, undefined, lastPage) as Route);
  }
  const incomes = snapshot.rows.map((row) => ({
    id: row.id,
    title: row.title,
    amount: row.amount,
    scheduledDate: row.scheduled_date,
    state: row.state,
    isRecurring: row.is_recurring,
    isSeriesRoot: false,
    frequency: row.frequency,
    categoryName: row.category_name,
  }));

  return (
    <div className="@container flex min-w-0 flex-col gap-6 pb-6">
      <IncomeHeader />

      <MaintenanceNotice
        status={snapshot.maintenanceStatus}
        description="Puedes consultar los ingresos ya guardados. Los totales por recibir y atrasados se calculan con los registros disponibles: pueden faltar ocurrencias de ingresos recurrentes."
      />

      <IncomeSummary
        receivedAmount={snapshot.summary.received_this_month}
        pendingAmount={snapshot.summary.pending_amount}
        overdueAmount={snapshot.summary.overdue_amount}
        pendingCount={snapshot.summary.pending_count}
        overdueCount={snapshot.summary.overdue_count}
      />

      <IncomeList
        incomes={incomes}
        totalCount={snapshot.total_count}
        filteredCount={snapshot.filtered_count}
        page={snapshot.page}
        today={snapshot.today}
        filters={filters}
      />
    </div>
  );
}
