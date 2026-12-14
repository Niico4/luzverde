import type { Metadata } from 'next';

import { sumMoney } from '@/lib/money';
import { getFinanceSnapshot } from '@/modules/finance/queries';

import { AccountsList } from './_components/accounts/account-list';
import { CreditsList } from './_components/credits/credit-list';
import { ObligationsAgenda } from './_components/obligations-agenda';
import { ObligationsHeader } from './_components/obligations-header';
import {
  ObligationsNavigation,
  ObligationsTabs,
  type ObligationsView,
} from './_components/obligations-navigation';
import { ObligationsSummary } from './_components/obligations-summary';

export const metadata: Metadata = {
  title: 'Obligaciones',
};

interface ObligationsPageProps {
  searchParams: Promise<{
    view?: string | string[];
  }>;
}

export default async function ObligationsPage({
  searchParams,
}: ObligationsPageProps) {
  const [{ view }, snapshot] = await Promise.all([
    searchParams,
    getFinanceSnapshot(),
  ]);

  const activeView: ObligationsView =
    view === 'creditos' || view === 'cuentas' ? view : 'todo';

  const { today, metrics, credits, installments, accounts } = snapshot;

  const navigation = <ObligationsNavigation />;

  const overdueReceivable = sumMoney(
    metrics.upcomingObligations.filter(
      (obligation) =>
        obligation.direction === 'INFLOW' && obligation.state === 'overdue',
    ),
    (obligation) => obligation.amount,
  ).toFixed(2);

  return (
    <div className="obligations @container mx-auto flex min-w-0 flex-col gap-5 pb-6 [--danger-soft-foreground:#c92a38] [--warning-soft-foreground:#a15c00]">
      <ObligationsHeader />

      <ObligationsSummary
        payable={metrics.payablePending}
        receivable={metrics.receivablePending}
        overduePayable={metrics.overdueAmount}
        overdueReceivable={overdueReceivable}
      />

      <div className="@container flex min-w-0 flex-col rounded-2xl border border-border bg-surface p-3 @min-[640px]:p-4 @min-[960px]:p-5">
        <ObligationsTabs activeView={activeView}>
          {activeView === 'todo' && (
            <ObligationsAgenda
              navigation={navigation}
              obligations={metrics.upcomingObligations}
              today={today}
            />
          )}

          {activeView === 'creditos' && (
            <CreditsList
              navigation={navigation}
              credits={credits}
              installments={installments}
              today={today}
            />
          )}

          {activeView === 'cuentas' && (
            <AccountsList
              navigation={navigation}
              accounts={accounts}
              today={today}
            />
          )}
        </ObligationsTabs>
      </div>
    </div>
  );
}
