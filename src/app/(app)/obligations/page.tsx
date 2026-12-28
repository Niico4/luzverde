import type { Metadata, Route } from 'next';
import { redirect } from 'next/navigation';

import { obligationState } from '@/modules/finance/metrics';
import type { ObligationItem } from '@/modules/finance/types';
import {
  OBLIGATIONS_PAGE_SIZE,
  obligationsHref,
  parseObligationsParams,
} from '@/modules/obligations/list-filters';
import { getObligationsListSnapshot } from '@/modules/obligations/queries';

import { AccountsList } from './_components/accounts/account-list';
import { CreditsList } from './_components/credits/credit-list';
import { ObligationsAgenda } from './_components/obligations-agenda';
import { ObligationsHeader } from './_components/obligations-header';
import {
  ObligationsNavigation,
  ObligationsTabs,
} from './_components/obligations-navigation';
import { ObligationsSummary } from './_components/obligations-summary';

export const metadata: Metadata = {
  title: 'Obligaciones',
};

interface ObligationsPageProps {
  searchParams: Promise<{
    [key: string]: string | string[] | undefined;
  }>;
}

export default async function ObligationsPage({
  searchParams,
}: ObligationsPageProps) {
  const filters = parseObligationsParams(await searchParams);
  const snapshot = await getObligationsListSnapshot(filters);
  const lastPage = Math.max(
    1,
    Math.ceil(snapshot.filtered_count / OBLIGATIONS_PAGE_SIZE),
  );
  if (filters.page > lastPage)
    redirect(obligationsHref({ ...filters, page: lastPage }) as Route);
  const activeView = filters.view;
  const { today } = snapshot;
  const obligations = snapshot.rows.flatMap<ObligationItem>((row) => {
    if (row.kind === 'credit') return [];
    if (row.kind === 'installment')
      return [
        {
          kind: 'installment' as const,
          id: row.id,
          href: obligationsHref(filters, row.credit_id, 'credit'),
          title: row.title,
          context: 'Cuota de crédito',
          amount: row.amount,
          dueDate: row.due_date,
          direction: 'OUTFLOW' as const,
          state: obligationState(row.due_date, today),
          installmentNumber: row.installment_number,
          installmentCount: row.installment_count,
          categoryName: row.category_name,
        },
      ];
    return [
      {
        kind: 'account' as const,
        id: row.id,
        href: obligationsHref(filters, row.id, 'account'),
        title: row.title,
        context:
          row.type === 'ACCOUNT_RECEIVABLE'
            ? 'Cuenta por cobrar'
            : row.counterparty_name || 'Cuenta por pagar',
        amount: row.remaining_balance,
        dueDate: row.due_date,
        direction:
          row.type === 'ACCOUNT_RECEIVABLE'
            ? ('INFLOW' as const)
            : ('OUTFLOW' as const),
        state: obligationState(row.due_date, today),
        categoryName: row.category_name,
      },
    ];
  });

  const navigation = <ObligationsNavigation />;

  return (
    <div className="obligations @container mx-auto flex min-w-0 flex-col gap-5 pb-6">
      <ObligationsHeader />

      <ObligationsSummary
        payable={snapshot.summary.payable}
        receivable={snapshot.summary.receivable}
        overduePayable={snapshot.summary.overdue_payable}
        overdueReceivable={snapshot.summary.overdue_receivable}
      />

      <div className="@container flex min-w-0 flex-col rounded-2xl border border-border bg-surface p-3 @min-[640px]:p-4 @min-[960px]:p-5">
        <ObligationsTabs activeView={activeView}>
          {activeView === 'all' && (
            <ObligationsAgenda
              navigation={navigation}
              obligations={obligations}
              today={today}
              filters={filters}
              totalCount={snapshot.total_count}
              filteredCount={snapshot.filtered_count}
            />
          )}

          {activeView === 'credits' && (
            <CreditsList
              navigation={navigation}
              credits={snapshot.rows.filter((row) => row.kind === 'credit')}
              today={today}
              filters={filters}
              totalCount={snapshot.total_count}
              filteredCount={snapshot.filtered_count}
            />
          )}

          {activeView === 'accounts' && (
            <AccountsList
              navigation={navigation}
              accounts={snapshot.rows.filter((row) => row.kind === 'account')}
              today={today}
              filters={filters}
              totalCount={snapshot.total_count}
              filteredCount={snapshot.filtered_count}
            />
          )}
        </ObligationsTabs>
      </div>
    </div>
  );
}
