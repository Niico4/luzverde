import {
  IconAlertCircle,
  IconArrowDownLeft,
  IconArrowUpRight,
} from '@tabler/icons-react';

import { cn } from '@/lib/cn';
import { formatCOP, money } from '@/lib/money';

interface ObligationsSummaryProps {
  payable: string;
  receivable: string;
  overduePayable: string;
  overdueReceivable: string;
}

export const ObligationsSummary = ({
  payable,
  receivable,
  overduePayable,
  overdueReceivable,
}: ObligationsSummaryProps) => {
  const metrics = [
    {
      label: 'Por pagar',
      amount: payable,
      overdueLabel: 'Pagos vencidos',
      overdueAmount: overduePayable,
      icon: IconArrowUpRight,
    },
    {
      label: 'Por cobrar',
      amount: receivable,
      overdueLabel: 'Cobros vencidos',
      overdueAmount: overdueReceivable,
      icon: IconArrowDownLeft,
    },
  ];

  return (
    <div className="grid min-w-0 gap-3 @min-[580px]:grid-cols-2">
      {metrics.map(
        ({ label, amount, overdueLabel, overdueAmount, icon: Icon }) => {
          const hasOverdue = money(overdueAmount).gt(0);

          return (
            <dl
              key={label}
              className="min-w-0 rounded-2xl border border-border bg-surface p-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-background text-muted">
                  <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
                </div>

                <div className="min-w-0 space-y-1">
                  <dt className="typography--body-sm font-medium text-muted">
                    {label}
                  </dt>

                  <dd className="typography--h1 font-semibold wrap-anywhere text-foreground tabular-nums">
                    {formatCOP(amount)}
                  </dd>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-border pt-3">
                <dt
                  className={cn(
                    'typography--body-xs flex items-center gap-1.5 font-medium text-muted',
                    hasOverdue && 'text-red-600',
                  )}
                >
                  <IconAlertCircle
                    size={16}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />

                  {overdueLabel}
                </dt>

                <dd className="typography--body-sm font-semibold wrap-anywhere text-foreground tabular-nums">
                  {formatCOP(overdueAmount)}
                </dd>
              </div>
            </dl>
          );
        },
      )}
    </div>
  );
};
