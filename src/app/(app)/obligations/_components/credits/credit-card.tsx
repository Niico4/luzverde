import { Chip } from '@heroui/react';
import {
  IconAlertCircle,
  IconArrowRight,
  IconCircleCheck,
  IconClock,
  IconCreditCard,
  IconInfoCircle,
} from '@tabler/icons-react';
import Link from 'next/link';

import { AccountProgress } from '@/components/account-progress';
import { NavigationPendingHint } from '@/components/navigation-pending-hint';
import { cn } from '@/lib/cn';
import { dueDescriptor, formatDateCompact } from '@/lib/dates';
import { formatCOP, sumMoney } from '@/lib/money';
import { obligationState } from '@/modules/finance/metrics';
import type {
  ObligationCredit,
  ObligationInstallment,
} from '@/modules/obligations/read-contracts';

interface CreditCardProps {
  credit: ObligationCredit;
  installments: readonly ObligationInstallment[];
  today: string;
}

export const CreditCard = ({
  credit,
  installments,
  today,
}: CreditCardProps) => {
  const paidInstallments = installments.filter(
    (installment) =>
      installment.state === 'paid' || installment.state === 'paid_late',
  );

  const pendingInstallments = installments
    .filter(
      (installment) =>
        installment.state === 'pending' || installment.state === 'overdue',
    )
    .sort((a, b) => a.due_date.localeCompare(b.due_date));

  const nextInstallment = pendingInstallments[0];

  const pendingBalance = sumMoney(
    pendingInstallments,
    (installment) => installment.total_amount,
  );

  const progress =
    installments.length > 0
      ? (paidInstallments.length / installments.length) * 100
      : 0;

  const isActive = credit.state === 'active';

  const dueState = nextInstallment
    ? obligationState(nextInstallment.due_date, today)
    : null;

  const isOverdue = dueState === 'overdue';

  const requiresAttention = dueState === 'today' || dueState === 'soon';

  const DueIcon = isOverdue
    ? IconAlertCircle
    : requiresAttention
      ? IconInfoCircle
      : IconClock;

  const statusLabel =
    credit.state === 'liquidated'
      ? 'Liquidado'
      : credit.state === 'completed'
        ? 'Completado'
        : 'Activo';

  return (
    <Link
      href={`/credits/${credit.id}`}
      prefetch={false}
      className="group @container relative flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-surface p-4 hover:border-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-safe:transition-colors @min-[420px]:p-5"
    >
      <NavigationPendingHint />
      <header className="flex min-w-0 items-start gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-background text-muted">
          <IconCreditCard size={23} strokeWidth={1.75} aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="typography--body font-semibold wrap-break-word text-foreground">
            {credit.title}
          </h3>

          <p className="typography--body-xs wrap-break-word text-muted tabular-nums">
            {credit.creditor_name || 'Sin entidad'} · {credit.installment_count}{' '}
            cuotas
          </p>

          {credit.category && (
            <p className="typography--body-xs text-muted">
              {credit.category.name}
            </p>
          )}
        </div>

        <Chip
          color={isActive ? 'accent' : 'success'}
          variant="soft"
          size="sm"
          className="min-h-6 shrink-0 gap-1 px-2.5"
        >
          {!isActive && (
            <IconCircleCheck size={13} strokeWidth={1.75} aria-hidden="true" />
          )}

          <Chip.Label className="font-medium">{statusLabel}</Chip.Label>
        </Chip>
      </header>

      <dl className="grid min-w-0 grid-cols-2 gap-4 border-y border-border py-4">
        <div className="min-w-0 space-y-1.5">
          <dt className="typography--body-xs text-muted">Saldo pendiente</dt>

          <dd className="typography--h4 font-semibold wrap-anywhere text-foreground tabular-nums">
            {formatCOP(pendingBalance)}
          </dd>
        </div>

        <div className="min-w-0 space-y-1.5 border-l border-border pl-4">
          <dt className="typography--body-xs text-muted tabular-nums">
            {nextInstallment
              ? `Cuota ${nextInstallment.installment_number} de ${credit.installment_count}`
              : 'Próxima cuota'}
          </dt>

          <dd className="space-y-1">
            {nextInstallment ? (
              <>
                <p className="typography--body font-semibold wrap-anywhere text-foreground tabular-nums">
                  {formatCOP(nextInstallment.total_amount)}
                </p>

                <p
                  className={cn(
                    'typography--body-xs flex flex-wrap items-center gap-1 text-muted tabular-nums',
                    isOverdue && 'text-red-600',
                    requiresAttention && 'text-amber-600',
                  )}
                >
                  <DueIcon
                    size={14}
                    strokeWidth={1.75}
                    className="shrink-0"
                    aria-hidden="true"
                  />

                  {isOverdue && 'Vencida · '}

                  {requiresAttention && (
                    <>
                      {dueDescriptor(nextInstallment.due_date, today).label}
                      {' · '}
                    </>
                  )}

                  <time dateTime={nextInstallment.due_date}>
                    {formatDateCompact(nextInstallment.due_date)}
                  </time>
                </p>
              </>
            ) : (
              <p className="typography--body-sm text-muted">
                Sin cuotas pendientes
              </p>
            )}
          </dd>
        </div>
      </dl>

      <AccountProgress
        value={progress}
        label={`Cuotas pagadas · ${paidInstallments.length} de ${credit.installment_count}`}
      />

      <footer className="mt-auto flex min-h-8 items-center justify-between gap-2 border-t border-border pt-3">
        <span className="typography--body-sm font-medium text-accent">
          Ver crédito
        </span>

        <IconArrowRight
          size={18}
          strokeWidth={1.75}
          className="shrink-0 text-accent motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </footer>
    </Link>
  );
};
