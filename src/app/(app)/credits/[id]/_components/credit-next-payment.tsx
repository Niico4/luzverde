import { Chip, Typography } from '@heroui/react';
import {
  IconAlertCircle,
  IconCalendarCheck,
  IconCircleCheck,
  IconClock,
  IconInfoCircle,
} from '@tabler/icons-react';

import { IllustratedEmptyState } from '@/components/illustrated-empty-state';
import { cn } from '@/lib/cn';
import { dueDescriptor, formatDateLong } from '@/lib/dates';
import { formatCOPDecimal, money } from '@/lib/money';
import { obligationState } from '@/modules/finance/metrics';
import type {
  CreditWithCategory,
  InstallmentRow,
} from '@/modules/finance/types';
import { PayInstallmentDialog } from '@/modules/obligations/credits/components/pay-installment-dialog';
import { SettleCreditDialog } from '@/modules/obligations/credits/components/settle-credit-dialog';
import type { CreditDetail } from '@/modules/obligations/credits/queries';

interface CreditNextPaymentProps {
  credit: CreditWithCategory;
  installment?: InstallmentRow;
  quote: CreditDetail['settlementQuote'];
  pendingCount: number;
  today: string;
}

export const CreditNextPayment = ({
  credit,
  installment,
  quote,
  pendingCount,
  today,
}: CreditNextPaymentProps) => {
  const isActive = credit.state === 'active';

  const canPay = isActive && Boolean(installment);

  const canSettle = isActive && money(quote.contractual_remaining).gt(0);

  const dueState = installment
    ? obligationState(installment.due_date, today)
    : null;

  const isOverdue = dueState === 'overdue';

  const requiresAttention = dueState === 'today' || dueState === 'soon';

  const StatusIcon = isOverdue
    ? IconAlertCircle
    : requiresAttention
      ? IconInfoCircle
      : IconClock;

  const statusLabel = isOverdue
    ? 'Vencida'
    : dueState === 'today'
      ? 'Vence hoy'
      : dueState === 'soon'
        ? 'Vence pronto'
        : 'Pendiente';

  const statusColor = isOverdue
    ? 'danger'
    : requiresAttention
      ? 'warning'
      : 'default';

  return (
    <section
      aria-labelledby="credit-next-payment-heading"
      className="@container flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-surface p-4 @min-[420px]:p-5"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <Typography
          id="credit-next-payment-heading"
          type="body"
          weight="semibold"
        >
          {isActive ? 'Próxima cuota' : 'Estado del crédito'}
        </Typography>

        {canPay && (
          <Chip
            color={statusColor}
            variant="soft"
            size="sm"
            className={cn(
              'min-h-6 shrink-0 gap-1 px-2.5',
              isOverdue && 'text-red-600',
              requiresAttention && 'text-amber-600',
            )}
          >
            <StatusIcon size={13} strokeWidth={1.75} aria-hidden="true" />

            <Chip.Label
              className={cn(
                'font-medium',
                isOverdue && 'text-red-600',
                requiresAttention && 'text-amber-600',
              )}
            >
              {statusLabel}
            </Chip.Label>
          </Chip>
        )}
      </header>

      {isActive ? (
        <>
          {installment ? (
            <div className="min-w-0 space-y-2">
              <p className="typography--body-sm text-muted tabular-nums">
                Cuota {installment.installment_number} de{' '}
                {credit.installment_count}
              </p>

              <p className="typography--h1 font-semibold wrap-anywhere text-foreground tabular-nums">
                {formatCOPDecimal(installment.total_amount)}
              </p>

              <div
                className={cn(
                  'typography--body-xs flex flex-wrap items-center gap-1.5 text-muted tabular-nums',
                  isOverdue && 'text-red-600',
                  requiresAttention && 'text-amber-600',
                )}
              >
                <StatusIcon
                  size={15}
                  strokeWidth={1.75}
                  className="shrink-0"
                  aria-hidden="true"
                />

                <span>{dueDescriptor(installment.due_date, today).label}</span>

                <span aria-hidden="true">·</span>

                <time dateTime={installment.due_date}>
                  {formatDateLong(installment.due_date)}
                </time>
              </div>
            </div>
          ) : (
            <IllustratedEmptyState
              icon={IconCalendarCheck}
              title="Sin cuotas pendientes"
              description="No hay cuotas disponibles para registrar un pago."
              className="flex-1"
            />
          )}

          {(canPay || canSettle) && (
            <div className="mt-auto space-y-2.5 border-t border-border pt-4">
              <div className="flex flex-col items-stretch gap-2 [&>button]:w-full">
                {installment && (
                  <PayInstallmentDialog
                    key={installment.id}
                    installment={{
                      id: installment.id,
                      installment_number: installment.installment_number,
                      installment_count: credit.installment_count,
                      total_amount: installment.total_amount,
                      due_date: installment.due_date,
                      title: credit.title,
                    }}
                  />
                )}

                {canSettle && (
                  <SettleCreditDialog
                    creditId={credit.id}
                    title={credit.title}
                    quote={quote}
                    installmentCount={pendingCount}
                  />
                )}
              </div>

              {canPay && pendingCount > 1 && (
                <p className="typography--body-xs text-center leading-relaxed text-muted">
                  Las cuotas se pagan en orden cronológico.
                </p>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center">
          <IllustratedEmptyState
            icon={IconCircleCheck}
            title={
              credit.state === 'liquidated'
                ? 'Crédito liquidado'
                : 'Crédito completado'
            }
            description={
              credit.state === 'liquidated'
                ? credit.settlement_total != null
                  ? `Liquidado por ${formatCOPDecimal(
                      credit.settlement_total,
                    )}.`
                  : 'El crédito fue liquidado anticipadamente.'
                : 'Todas las cuotas están pagadas.'
            }
          />
        </div>
      )}
    </section>
  );
};
