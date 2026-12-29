import {
  IconAlertCircle,
  IconArrowDownLeft,
  IconArrowUpRight,
  IconChevronRight,
  IconClock,
  IconInfoCircle,
} from '@tabler/icons-react';
import type { Route } from 'next';
import Link from 'next/link';

import { PendingLinkIcon } from '@/components/pending-link-icon';
import { cn } from '@/lib/cn';
import { dueDescriptor, formatDateCompact } from '@/lib/dates';
import { formatCOP } from '@/lib/money';
import type { ObligationItem } from '@/modules/finance/types';

interface ObligationCardProps {
  obligation: ObligationItem;
  today: string;
  compact?: boolean;
}

export const ObligationCard = ({
  obligation,
  today,
  compact = false,
}: ObligationCardProps) => {
  const descriptor = dueDescriptor(obligation.dueDate, today);

  const isInflow = obligation.direction === 'INFLOW';
  const isOverdue = obligation.state === 'overdue';
  const isInstallment = obligation.kind === 'installment';

  const requiresAttention =
    obligation.state === 'today' || obligation.state === 'soon';

  const DirectionIcon = isInflow ? IconArrowDownLeft : IconArrowUpRight;

  const StatusIcon = isOverdue
    ? IconAlertCircle
    : requiresAttention
      ? IconInfoCircle
      : IconClock;

  const directionLabel = isInflow ? 'Por cobrar' : 'Por pagar';

  const creditPreview =
    obligation.installmentNumber != null && obligation.installmentCount != null
      ? `Cuota ${obligation.installmentNumber} de ${obligation.installmentCount}`
      : 'Crédito';

  const accountPreview = [obligation.context, obligation.categoryName]
    .filter(Boolean)
    .join(' · ');

  const description = isInstallment ? creditPreview : accountPreview;

  return (
    <Link
      href={obligation.href as Route}
      prefetch={false}
      className="group @container relative block min-w-0 rounded-xl border border-border bg-surface px-3 py-3 hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-safe:transition-colors"
    >
      <div className="flex min-w-0 items-center gap-3">
        <div className="hidden size-10 shrink-0 items-center justify-center rounded-xl bg-background text-muted @min-[640px]:flex">
          <DirectionIcon size={20} strokeWidth={1.75} aria-hidden="true" />
        </div>

        <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 @min-[640px]:grid-cols-[minmax(0,1fr)_minmax(0,11rem)_minmax(0,10rem)] @min-[640px]:gap-x-4">
          <div className="col-span-2 col-start-1 row-start-1 min-w-0 space-y-1 @min-[640px]:col-span-1">
            <p className="typography--body-sm font-semibold wrap-break-word text-foreground">
              {obligation.title}
            </p>

            {description ? (
              <p className="typography--body-xs truncate text-muted @min-[640px]:whitespace-normal">
                {description}
              </p>
            ) : null}
          </div>

          <div className="col-start-1 row-start-2 min-w-0 space-y-1 @min-[640px]:col-start-2 @min-[640px]:row-start-1">
            <p
              className={cn(
                'typography--body-xs flex items-center gap-1.5 font-medium text-muted',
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

              <span>{isOverdue ? 'Vencido' : descriptor.label}</span>
            </p>

            <p className="typography--body-xs text-muted tabular-nums">
              {isOverdue && <>{descriptor.label} · </>}

              <time dateTime={obligation.dueDate}>
                {formatDateCompact(obligation.dueDate)}
              </time>
            </p>
          </div>

          <div className="col-start-2 row-start-2 min-w-0 space-y-1 text-right @min-[640px]:col-start-3 @min-[640px]:row-start-1">
            <p className="typography--body-xs flex items-center justify-end gap-1 text-muted">
              <DirectionIcon
                size={14}
                strokeWidth={1.75}
                className="shrink-0 @min-[640px]:hidden"
                aria-hidden="true"
              />
              {directionLabel}
            </p>

            <p className="typography--body font-semibold whitespace-nowrap text-foreground tabular-nums">
              {formatCOP(obligation.amount)}
            </p>
          </div>
        </div>

        {!compact && (
          <PendingLinkIcon className="hidden size-4.25 text-muted @min-[640px]:inline-flex">
            <IconChevronRight
              size={17}
              strokeWidth={1.75}
              className="motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
            />
          </PendingLinkIcon>
        )}
      </div>
    </Link>
  );
};
