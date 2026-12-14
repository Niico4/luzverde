import { Typography } from '@heroui/react';
import {
  IconCircleCheck,
  IconClock,
  IconInfoCircle,
} from '@tabler/icons-react';

import { cn } from '@/lib/cn';
import { formatCOPDecimal } from '@/lib/money';

interface IncomeSummaryProps {
  receivedAmount: string;
  pendingAmount: string;
  overdueAmount: string;
  pendingCount: number;
  overdueCount: number;
}

export const IncomeSummary = ({
  receivedAmount,
  pendingAmount,
  overdueAmount,
  pendingCount,
  overdueCount,
}: IncomeSummaryProps) => {
  const hasOverdue = overdueCount > 0;

  return (
    <section
      aria-label="Resumen de ingresos"
      className="grid min-w-0 gap-3 @min-[640px]:grid-cols-2"
    >
      <div className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <IconCircleCheck size={24} strokeWidth={1.75} aria-hidden="true" />
          </div>

          <div className="min-w-0 space-y-1">
            <Typography type="body-sm" color="muted">
              Recibido este mes
            </Typography>

            <Typography
              type="h1"
              weight="semibold"
              className="wrap-anywhere tabular-nums"
            >
              {formatCOPDecimal(receivedAmount)}
            </Typography>
          </div>
        </div>

        <div className="mt-auto border-t border-border pt-3">
          <p className="typography--body-xs text-muted">
            Dinero recibido durante el mes actual.
          </p>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface-secondary text-muted">
            <IconClock size={24} strokeWidth={1.75} aria-hidden="true" />
          </div>

          <div className="min-w-0 space-y-1">
            <Typography type="body-sm" color="muted">
              Por recibir
            </Typography>

            <Typography
              type="h1"
              weight="semibold"
              className="wrap-anywhere tabular-nums"
            >
              {formatCOPDecimal(pendingAmount)}
            </Typography>
          </div>
        </div>

        <div className="mt-auto flex min-w-0 flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <div
            className={cn(
              'flex min-w-0 items-center gap-1.5',
              hasOverdue ? 'text-amber-600' : 'text-muted',
            )}
          >
            {hasOverdue ? (
              <IconInfoCircle
                size={16}
                strokeWidth={1.75}
                className="shrink-0"
                aria-hidden="true"
              />
            ) : (
              <IconClock
                size={16}
                strokeWidth={1.75}
                className="shrink-0"
                aria-hidden="true"
              />
            )}

            <span className="typography--body-xs font-medium">
              {hasOverdue ? 'Ingresos atrasados' : 'Ingresos pendientes'}
            </span>
          </div>

          <span className="typography--body-sm min-w-0 font-semibold wrap-anywhere tabular-nums">
            {hasOverdue ? formatCOPDecimal(overdueAmount) : pendingCount}
          </span>
        </div>
      </div>
    </section>
  );
};
