import type { Metadata } from 'next';

import { MaintenanceNotice } from '@/app/(app)/dashboard/_components/maintenance-notice';
import {
  getFinancialProjection,
  getUpcomingMovements,
} from '@/modules/finance/pending-movements';
import { getFinanceOverview } from '@/modules/finance/queries';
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
  const snapshot = await getFinanceOverview();

  const { today, metrics, maintenanceStatus } = snapshot;

  const { weeks, overdue, pendingMovements } = getInitialAgendaWindow(
    snapshot,
    today,
  );

  const upcoming = getUpcomingMovements(pendingMovements, today);
  const projection = getFinancialProjection(pendingMovements, today);

  return (
    <div className="dashboard @container mx-auto flex min-w-0 flex-col gap-4 pb-6">
      <DashboardHeader today={today} />

      <MaintenanceNotice
        status={maintenanceStatus}
        description="Podrían faltar algunos ingresos previstos. Tus movimientos registrados siguen disponibles."
      />

      <OverdueAlerts today={today} entries={overdue} />

      <div className="grid min-w-0 items-start gap-4 @min-[960px]:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="@container min-w-0 rounded-2xl border border-border bg-surface p-4 @min-[960px]:col-span-full @min-[1120px]:p-5">
          <ObligationsSummary
            payable={metrics.payablePending}
            receivable={metrics.receivablePending}
          />
        </div>

        <div className="min-w-0 @min-[960px]:col-start-1 @min-[960px]:row-start-3">
          <WeeklyAgenda
            today={today}
            initialWeeks={weeks}
            maintenanceStatus={maintenanceStatus}
          />
        </div>

        <div className="@container min-w-0 rounded-2xl border border-border bg-surface p-4 @min-[960px]:col-start-2 @min-[960px]:row-start-3 @min-[1120px]:p-5">
          <UpcomingMovements
            today={today}
            movements={upcoming}
            maintenanceStatus={maintenanceStatus}
          />
        </div>

        <div className="@container min-w-0 rounded-2xl border border-border bg-surface p-4 @min-[960px]:col-span-full @min-[960px]:row-start-2 @min-[1120px]:p-5">
          <FinancialProjection
            projection={projection}
            maintenanceStatus={maintenanceStatus}
          />
        </div>
      </div>
    </div>
  );
}
