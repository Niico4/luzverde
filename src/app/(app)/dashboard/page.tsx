import type { Metadata } from 'next';

import {
  getFinancialProjection,
  getUpcomingMovements,
} from '@/modules/finance/pending-movements';
import { getFinanceSnapshot } from '@/modules/finance/queries';
import { getInitialAgendaWindow } from '@/modules/finance/weekly-agenda';

import { WeeklyAgenda } from './_components/agenda/weekly-agenda';
import { DashboardHeader } from './_components/dashboard-header';
import { ObligationsSummary } from './_components/obligations-summary';
import { OverdueAlerts } from './_components/overdue/overdue-alerts';
import { FinancialProjection } from './_components/projection/financial-projection';
import { UpcomingMovements } from './_components/upcoming/upcoming-movements';

export const metadata: Metadata = {
  title: 'Inicio',
};

export default async function DashboardPage() {
  const snapshot = await getFinanceSnapshot();

  const { today, metrics } = snapshot;

  const { weeks, overdue, pendingMovements } = getInitialAgendaWindow(
    snapshot,
    today,
  );

  const upcoming = getUpcomingMovements(pendingMovements, today);
  const projection = getFinancialProjection(pendingMovements, today);

  return (
    <div className="dashboard @container mx-auto space-y-4 pb-6 [--muted:#54635d]">
      <DashboardHeader today={today} />
      <OverdueAlerts today={today} entries={overdue} />
      <WeeklyAgenda today={today} initialWeeks={weeks} />

      <div className="grid min-w-0 items-stretch gap-4 pt-3 @min-[620px]:pt-5 @min-[840px]:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="border-border bg-surface @container flex min-w-0 flex-1 flex-col rounded-xl border p-4 @min-[1120px]:p-5">
            <UpcomingMovements today={today} movements={upcoming} />
          </div>

          <div className="border-border bg-surface min-w-0 rounded-xl border p-4 @min-[1120px]:p-5">
            <ObligationsSummary
              payable={metrics.payablePending}
              receivable={metrics.receivablePending}
            />
          </div>
        </div>

        <div className="border-border bg-surface @container flex min-w-0 flex-col rounded-xl border p-4 @min-[1120px]:p-5">
          <FinancialProjection projection={projection} />
        </div>
      </div>
    </div>
  );
}
