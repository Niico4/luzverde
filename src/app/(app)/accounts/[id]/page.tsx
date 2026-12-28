import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { todayInBogota } from '@/lib/dates';
import { money } from '@/lib/money';
import { requireUser } from '@/modules/auth/session';
import {
  obligationsHref,
  parseObligationsParams,
} from '@/modules/obligations/list-filters';
import { getAccountEditMode } from '@/modules/obligations/simple-accounts/edit-mode';
import { parseAccountHistoryPage } from '@/modules/obligations/simple-accounts/history-pagination';
import {
  getAccountDetail,
  getAccountTitle,
} from '@/modules/obligations/simple-accounts/queries';

import { AccountDetailHeader } from './_components/account-detail-header';
import { AccountHistory } from './_components/account-history';
import { AccountInformation } from './_components/account-information';
import { AccountNextPayment } from './_components/account-next-payment';
import { AccountSummary } from './_components/account-summary';

interface AccountDetailPageProps {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({
  params,
}: AccountDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  return {
    title: (await getAccountTitle(id)) ?? 'Cuenta',
  };
}

export default async function AccountDetailPage({
  params,
  searchParams,
}: AccountDetailPageProps) {
  await requireUser();

  const { id } = await params;
  const query = await searchParams;
  const filters = parseObligationsParams(query);
  const back = obligationsHref(
    filters.view === 'credits'
      ? {
          ...filters,
          view: 'accounts',
          status: 'all',
          direction: 'all',
          sort: 'asc',
          page: 1,
        }
      : query.view === 'all' || query.view === 'accounts'
        ? filters
        : { ...filters, view: 'accounts' },
  );
  const detail = await getAccountDetail(id, {
    paymentsPage: parseAccountHistoryPage(query.paymentsPage),
    reschedulesPage: parseAccountHistoryPage(query.reschedulesPage),
    movement: typeof query.movement === 'string' ? query.movement : undefined,
  });

  if (!detail) notFound();

  const { account, payments, reschedules } = detail;

  const today = todayInBogota();

  const receivable = account.type === 'ACCOUNT_RECEIVABLE';

  const initialAmount = money(account.initial_amount);
  const remainingBalance = money(account.remaining_balance);

  const paidAmount = initialAmount.minus(remainingBalance);

  const hasValidAmounts =
    initialAmount.gt(0) &&
    remainingBalance.gte(0) &&
    remainingBalance.lte(initialAmount);

  const progress = hasValidAmounts
    ? paidAmount.div(initialAmount).mul(100).toNumber()
    : null;

  const isOpen = account.state !== 'paid' && remainingBalance.gt(0);

  const hasPayments = payments.total > 0;
  const hasReschedules = reschedules.total > 0;

  const editMode = getAccountEditMode(account, hasPayments, hasReschedules);
  const canEdit = editMode === 'full' || editMode === 'metadata';

  const canDelete = isOpen && !hasPayments;

  return (
    <div className="@container mx-auto flex min-w-0 flex-col gap-5 pb-6">
      <AccountDetailHeader
        back={back}
        account={account}
        canEdit={canEdit}
        canDelete={canDelete}
      />

      <div className="grid min-w-0 items-stretch gap-3 @min-[760px]:grid-cols-2">
        <AccountSummary
          receivable={receivable}
          initialAmount={initialAmount.toFixed(2)}
          remainingBalance={remainingBalance.toFixed(2)}
          paidAmount={paidAmount.toFixed(2)}
          progress={progress}
        />

        <AccountNextPayment account={account} isOpen={isOpen} today={today} />
      </div>

      <AccountInformation account={account} />

      <AccountHistory
        accountId={id}
        payments={payments}
        reschedules={reschedules}
        receivable={receivable}
      />
    </div>
  );
}
