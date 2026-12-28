import { Chip, Typography } from '@heroui/react';
import {
  IconAlertCircle,
  IconCircleCheck,
  IconClock,
  IconInfoCircle,
} from '@tabler/icons-react';

import { IllustratedEmptyState } from '@/components/illustrated-empty-state';
import { cn } from '@/lib/cn';
import { dueDescriptor, formatDateLong } from '@/lib/dates';
import { obligationState } from '@/modules/finance/metrics';
import { PayAccountDialog } from '@/modules/obligations/simple-accounts/components/pay-account-dialog';
import { RescheduleAccountDialog } from '@/modules/obligations/simple-accounts/components/reschedule-account-dialog';
import type { AccountDetail } from '@/modules/obligations/simple-accounts/queries';

interface AccountNextPaymentProps {
  account: AccountDetail['account'];
  isOpen: boolean;
  today: string;
}

export const AccountNextPayment = ({
  account,
  isOpen,
  today,
}: AccountNextPaymentProps) => {
  const receivable = account.type === 'ACCOUNT_RECEIVABLE';

  const dueState = obligationState(account.due_date, today);
  const isOverdue = dueState === 'overdue';
  const requiresAttention = dueState === 'today' || dueState === 'soon';

  const StatusIcon = isOverdue
    ? IconAlertCircle
    : requiresAttention
      ? IconInfoCircle
      : IconClock;

  const statusColor = isOverdue
    ? 'danger'
    : requiresAttention
      ? 'warning'
      : 'default';

  const statusLabel = isOverdue
    ? 'Vencida'
    : dueState === 'today'
      ? 'Vence hoy'
      : dueState === 'soon'
        ? 'Vence pronto'
        : 'Pendiente';

  return (
    <section
      aria-labelledby="account-next-payment-heading"
      className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-surface p-4 sm:p-5"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <Typography
          id="account-next-payment-heading"
          type="body"
          weight="semibold"
        >
          {isOpen ? 'Próximo vencimiento' : 'Estado de la cuenta'}
        </Typography>

        {isOpen && (
          <Chip
            color={statusColor}
            variant="soft"
            size="sm"
            className="min-h-6 shrink-0 gap-1 px-2.5"
          >
            <StatusIcon size={13} strokeWidth={1.75} aria-hidden="true" />

            <Chip.Label className="font-medium">{statusLabel}</Chip.Label>
          </Chip>
        )}
      </header>

      {isOpen ? (
        <>
          <div className="min-w-0 space-y-2">
            <Typography type="body-sm" color="muted">
              {receivable ? 'Fecha prevista de cobro' : 'Fecha límite de pago'}
            </Typography>

            <Typography
              type="h3"
              weight="semibold"
              className="wrap-break-word tabular-nums"
            >
              <time dateTime={account.due_date}>
                {formatDateLong(account.due_date)}
              </time>
            </Typography>

            <div
              className={cn(
                'typography--body-sm flex items-center gap-1.5 text-muted',
                isOverdue && 'text-red-600',
                requiresAttention && 'text-amber-600',
              )}
            >
              <StatusIcon
                size={16}
                strokeWidth={1.75}
                className="shrink-0"
                aria-hidden="true"
              />

              <span className="tabular-nums">
                {dueDescriptor(account.due_date, today).label}
              </span>
            </div>
          </div>

          <div className="mt-auto flex flex-col items-stretch gap-2 border-t border-border pt-4 [&>button]:w-full">
            <PayAccountDialog
              key={`payment-${account.id}`}
              account={{
                id: account.id,
                title: account.title,
                remaining_balance: account.remaining_balance,
                type: account.type,
              }}
            />

            <RescheduleAccountDialog
              key={`reschedule-${account.id}-${account.edit_revision}`}
              account={{
                id: account.id,
                due_date: account.due_date,
                edit_revision: account.edit_revision,
              }}
            />
          </div>
        </>
      ) : (
        <IllustratedEmptyState
          icon={IconCircleCheck}
          title={receivable ? 'Cobro completado' : 'Cuenta pagada'}
          description={
            account.paid_business_date
              ? `Registrada el ${formatDateLong(account.paid_business_date)}.`
              : 'No queda saldo pendiente.'
          }
          className="flex-1"
        />
      )}
    </section>
  );
};
