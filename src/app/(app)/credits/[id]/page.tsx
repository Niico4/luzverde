import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { todayInBogota } from '@/lib/dates';
import { sumMoney } from '@/lib/money';
import { requireUser } from '@/modules/auth/session';
import { getCreditDetail } from '@/modules/obligations/credits/queries';
import {
  obligationsHref,
  parseObligationsParams,
} from '@/modules/obligations/list-filters';

import { CreditDetailHeader } from './_components/credit-detail-header';
import { CreditInformation } from './_components/credit-information';
import { CreditInstallments } from './_components/credit-installments';
import { CreditNextPayment } from './_components/credit-next-payment';
import { CreditPaymentHistory } from './_components/credit-payment-history';
import { CreditSummary } from './_components/credit-summary';

interface CreditDetailPageProps {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({
  params,
}: CreditDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const detail = await getCreditDetail(id);

  return {
    title: detail?.credit.title ?? 'Crédito',
  };
}

export default async function CreditDetailPage({
  params,
  searchParams,
}: CreditDetailPageProps) {
  await requireUser();

  const { id } = await params;
  const query = await searchParams;
  const filters = parseObligationsParams(query);
  const back = obligationsHref(
    filters.view === 'accounts'
      ? {
          ...filters,
          view: 'credits',
          status: 'all',
          direction: 'all',
          search: '',
          page: 1,
        }
      : query.view === 'all' || query.view === 'credits'
        ? filters
        : { ...filters, view: 'credits' },
  );
  const detail = await getCreditDetail(id);

  if (!detail) notFound();

  const { credit, installments, payments, settlementQuote } = detail;

  const today = todayInBogota();

  const pendingInstallments = installments.filter(
    ({ state }) => state === 'pending' || state === 'overdue',
  );

  const paidInstallments = installments.filter(
    ({ state }) => state === 'paid' || state === 'paid_late',
  );

  const outstanding = sumMoney(
    pendingInstallments,
    (installment) => installment.total_amount,
  ).toFixed(2);

  const paidAmount = sumMoney(
    paidInstallments,
    (installment) => installment.total_amount,
  ).toFixed(2);

  const totalPlan = sumMoney(
    installments,
    (installment) => installment.total_amount,
  ).toFixed(2);

  const progress =
    installments.length > 0
      ? (paidInstallments.length / installments.length) * 100
      : 0;

  const isActive = credit.state === 'active';

  const hasPayments = payments.length > 0 || paidInstallments.length > 0;

  const canEdit = isActive && !hasPayments;
  const canDelete = isActive && !hasPayments;

  const nextInstallment = isActive ? pendingInstallments[0] : undefined;

  return (
    <div className="@container mx-auto flex min-w-0 flex-col gap-5 pb-6">
      <CreditDetailHeader
        back={back}
        credit={credit}
        canEdit={canEdit}
        canDelete={canDelete}
      />

      <div className="grid min-w-0 items-stretch gap-3 @min-[760px]:grid-cols-2">
        <CreditSummary
          outstanding={outstanding}
          paidAmount={paidAmount}
          totalPlan={totalPlan}
          paidCount={paidInstallments.length}
          pendingCount={pendingInstallments.length}
          installmentCount={installments.length}
          progress={progress}
        />

        <CreditNextPayment
          credit={credit}
          installment={nextInstallment}
          quote={settlementQuote}
          pendingCount={pendingInstallments.length}
          today={today}
        />
      </div>

      <CreditInformation credit={credit} firstInstallment={installments[0]} />

      <CreditInstallments
        installments={installments}
        installmentCount={credit.installment_count}
        showBreakdown={credit.mode === 'CALCULATED'}
        nextInstallmentId={nextInstallment?.id}
        today={today}
      />

      <CreditPaymentHistory payments={payments} />
    </div>
  );
}
