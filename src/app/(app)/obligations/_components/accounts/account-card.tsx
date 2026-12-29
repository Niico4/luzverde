import { Chip } from '@heroui/react';
import {
  IconAlertCircle,
  IconArrowDownLeft,
  IconArrowRight,
  IconArrowUpRight,
  IconCalendarClock,
  IconCircleCheck,
  IconClock,
  IconInfoCircle,
} from '@tabler/icons-react';
import type { Route } from 'next';
import Link from 'next/link';

import { AccountProgress } from '@/components/account-progress';
import { PendingLinkIcon } from '@/components/pending-link-icon';
import { cn } from '@/lib/cn';
import { dueDescriptor, formatDateCompact } from '@/lib/dates';
import { formatCOP, money } from '@/lib/money';
import { obligationState } from '@/modules/finance/metrics';
import type { ObligationsListRow } from '@/modules/obligations/read-contracts';

interface AccountCardProps {
  account: Extract<ObligationsListRow, { kind: 'account' }>;
  today: string;
  href: string;
}

export const AccountCard = ({ account, today, href }: AccountCardProps) => {
  const isReceivable = account.type === 'ACCOUNT_RECEIVABLE';

  const isPaid = account.state === 'paid';

  const isRescheduled = account.state === 'rescheduled';

  const dueState = obligationState(account.due_date, today);

  const isOverdue = !isPaid && dueState === 'overdue';

  const requiresAttention =
    !isPaid && (dueState === 'today' || dueState === 'soon');

  const DirectionIcon = isReceivable ? IconArrowDownLeft : IconArrowUpRight;

  const directionLabel = isReceivable ? 'Por cobrar' : 'Por pagar';

  const statusLabel = isPaid
    ? isReceivable
      ? 'Cobrada'
      : 'Pagada'
    : isOverdue
      ? 'Vencida'
      : isRescheduled
        ? 'Reprogramada'
        : 'Pendiente';

  const statusColor = isPaid ? 'success' : isOverdue ? 'danger' : 'default';

  const StatusIcon = isPaid
    ? IconCircleCheck
    : isOverdue
      ? IconAlertCircle
      : isRescheduled
        ? IconCalendarClock
        : IconClock;

  const DueIcon = isOverdue
    ? IconAlertCircle
    : requiresAttention
      ? IconInfoCircle
      : IconClock;

  const initialAmount = money(account.initial_amount);

  const progress = initialAmount.gt(0)
    ? initialAmount
        .minus(account.remaining_balance)
        .div(initialAmount)
        .mul(100)
        .toNumber()
    : 0;

  const descriptor = dueDescriptor(account.due_date, today);

  return (
    <Link
      href={href as Route}
      prefetch={false}
      className="group @container relative flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-surface p-4 hover:border-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-safe:transition-colors @min-[420px]:p-5"
    >
      <header className="flex min-w-0 items-start gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-background text-muted">
          <DirectionIcon size={23} strokeWidth={1.75} aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="typography--body font-semibold wrap-break-word text-foreground">
            {account.title}
          </h3>

          <p className="typography--body-xs wrap-break-word text-muted">
            {account.counterparty_name || 'Sin contraparte'} · {directionLabel}
          </p>

          {account.category_name && (
            <p className="typography--body-xs text-muted">
              {account.category_name}
            </p>
          )}
        </div>

        <Chip
          color={statusColor}
          variant="soft"
          size="sm"
          className="min-h-6 shrink-0 gap-1 px-2.5"
        >
          <StatusIcon size={13} strokeWidth={1.75} aria-hidden="true" />

          <Chip.Label className="font-medium">{statusLabel}</Chip.Label>
        </Chip>
      </header>

      <dl className="grid min-w-0 grid-cols-2 gap-4 border-y border-border py-4">
        <div className="min-w-0 space-y-1.5">
          <dt className="typography--body-xs text-muted">Saldo pendiente</dt>

          <dd className="typography--h4 font-semibold wrap-anywhere text-foreground tabular-nums">
            {formatCOP(account.remaining_balance)}
          </dd>

          <dd className="typography--body-xs wrap-anywhere text-muted tabular-nums">
            Inicial: {formatCOP(account.initial_amount)}
          </dd>
        </div>

        <div className="min-w-0 space-y-1.5 border-l border-border pl-4">
          <dt className="typography--body-xs text-muted">Vencimiento</dt>

          <dd className="typography--body font-medium text-foreground tabular-nums">
            <time dateTime={account.due_date}>
              {formatDateCompact(account.due_date)}
            </time>
          </dd>

          {!isPaid && (
            <dd
              className={cn(
                'typography--body-xs flex items-center gap-1.5 text-muted tabular-nums',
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

              {descriptor.label}
            </dd>
          )}
        </div>
      </dl>

      <AccountProgress
        value={progress}
        label={isReceivable ? 'Progreso de cobro' : 'Progreso de pago'}
      />

      <footer className="mt-auto flex min-h-8 items-center justify-between gap-2 border-t border-border pt-3">
        <span className="typography--body-sm font-medium text-accent">
          Ver cuenta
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
