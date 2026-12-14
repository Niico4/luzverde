import { Typography } from '@heroui/react';
import { IconWallet } from '@tabler/icons-react';

import { AccountProgress } from '@/components/finance/obligation-card';
import { formatCOP } from '@/lib/money';

interface CreditSummaryProps {
  outstanding: string;
  paidAmount: string;
  totalPlan: string;
  paidCount: number;
  pendingCount: number;
  installmentCount: number;
  progress: number;
}

export const CreditSummary = ({
  outstanding,
  paidAmount,
  totalPlan,
  paidCount,
  pendingCount,
  installmentCount,
  progress,
}: CreditSummaryProps) => {
  return (
    <section
      aria-labelledby="credit-summary-heading"
      className="@container flex min-w-0 flex-col gap-5 rounded-2xl border border-border bg-surface p-4 @min-[420px]:p-5"
    >
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <Typography
            id="credit-summary-heading"
            type="body-sm"
            weight="medium"
            color="muted"
          >
            Saldo pendiente según el plan
          </Typography>

          <Typography
            type="h1"
            weight="semibold"
            className="wrap-anywhere text-foreground tabular-nums"
          >
            {formatCOP(outstanding)}
          </Typography>

          <p className="typography--body-xs text-muted tabular-nums">
            {pendingCount === 0
              ? 'No quedan cuotas pendientes.'
              : `${pendingCount} ${
                  pendingCount === 1 ? 'cuota pendiente' : 'cuotas pendientes'
                } de ${installmentCount}`}
          </p>
        </div>

        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-background text-muted">
          <IconWallet size={21} strokeWidth={1.75} aria-hidden="true" />
        </div>
      </div>

      <div className="mt-auto space-y-4 border-t border-border pt-4">
        <AccountProgress
          value={progress}
          label={`Cuotas pagadas · ${paidCount} de ${installmentCount}`}
        />

        <dl className="grid min-w-0 grid-cols-2 gap-3">
          <div className="min-w-0 space-y-1.5">
            <dt className="typography--body-xs text-muted">
              Importe de cuotas pagadas
            </dt>

            <dd className="typography--body font-semibold wrap-anywhere text-foreground tabular-nums">
              {formatCOP(paidAmount)}
            </dd>
          </div>

          <div className="min-w-0 space-y-1.5 border-l border-border pl-3">
            <dt className="typography--body-xs text-muted">Total del plan</dt>

            <dd className="typography--body font-semibold wrap-anywhere text-foreground tabular-nums">
              {formatCOP(totalPlan)}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
};
