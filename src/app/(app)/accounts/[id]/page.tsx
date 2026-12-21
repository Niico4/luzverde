import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { todayInBogota } from '@/lib/dates';
import { money } from '@/lib/money';
import { requireUser } from '@/modules/auth/session';
import { getAccountDetail } from '@/modules/obligations/simple-accounts/queries';

import { AccountDetailHeader } from './_components/account-detail-header';
import { AccountHistory } from './_components/account-history';
import { AccountInformation } from './_components/account-information';
import { AccountNextPayment } from './_components/account-next-payment';
import { AccountSummary } from './_components/account-summary';

interface AccountDetailPageProps {
  params: Promise<{
    id: string;
  }>;
}

export async function generateMetadata({
  params,
}: AccountDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const detail = await getAccountDetail(id);

  return {
    title: detail?.account.title ?? 'Cuenta',
  };
}

export default async function AccountDetailPage({
  params,
}: AccountDetailPageProps) {
  await requireUser();

  const { id } = await params;
  const detail = await getAccountDetail(id);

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

  const hasPayments = payments.length > 0;
  const hasReschedules = reschedules.length > 0;

  const canEdit = isOpen && !hasPayments && !hasReschedules;

  const canDelete = isOpen && !hasPayments;

  return (
    <div className="@container mx-auto flex min-w-0 flex-col gap-5 pb-6">
      <AccountDetailHeader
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
        payments={payments}
        reschedules={reschedules}
        receivable={receivable}
      />
    </div>
  );
}
