import { Chip } from '@heroui/react';
import {
  IconAlertCircle,
  IconArrowRight,
  IconCircleCheck,
  IconClock,
  IconCreditCard,
  IconInfoCircle,
} from '@tabler/icons-react';
import type { Route } from 'next';
import Link from 'next/link';

import { AccountProgress } from '@/components/account-progress';
import { PendingLinkIcon } from '@/components/pending-link-icon';
import { cn } from '@/lib/cn';
import { dueDescriptor, formatDateCompact } from '@/lib/dates';
import { formatCOP } from '@/lib/money';
import { obligationState } from '@/modules/finance/metrics';
import type { ObligationsListRow } from '@/modules/obligations/read-contracts';

interface CreditCardProps {
  credit: Extract<ObligationsListRow, { kind: 'credit' }>;
  today: string;
  href: string;
}

export const CreditCard = ({ credit, today, href }: CreditCardProps) => {
  const nextInstallment = credit.next_installment;
  const pendingBalance = credit.pending_balance;

  const progress =
    credit.installments_count > 0
      ? (credit.paid_count / credit.installments_count) * 100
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
      href={href as Route}
      prefetch={false}
      className="group @container relative flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-surface p-4 hover:border-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-safe:transition-colors @min-[420px]:p-5"
    >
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

          {credit.category_name && (
            <p className="typography--body-xs text-muted">
              {credit.category_name}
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
        label={`Cuotas pagadas · ${credit.paid_count} de ${credit.installment_count}`}
      />

      <footer className="mt-auto flex min-h-8 items-center justify-between gap-2 border-t border-border pt-3">
        <span className="typography--body-sm font-medium text-accent">
          Ver crédito
        </span>

        <PendingLinkIcon className="size-4.5 text-accent">
          <IconArrowRight
            size={18}
            strokeWidth={1.75}
            className="motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
          />
        </PendingLinkIcon>
      </footer>
    </Link>
  );
};
