import { Typography } from '@heroui/react';

import { AccountProgress } from '@/components/finance/obligation-card';
import { formatCOPDecimal } from '@/lib/money';

interface AccountSummaryProps {
  receivable: boolean;
  initialAmount: string;
  remainingBalance: string;
  paidAmount: string;
  progress: number | null;
}

export const AccountSummary = ({
  receivable,
  initialAmount,
  remainingBalance,
  paidAmount,
  progress,
}: AccountSummaryProps) => {
  return (
    <section
      aria-labelledby="account-summary-heading"
      className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-surface p-4 sm:p-5"
    >
      <Typography id="account-summary-heading" type="body" weight="semibold">
        Resumen de la cuenta
      </Typography>

      <div className="min-w-0 space-y-1">
        <Typography type="body-sm" color="muted">
          {receivable ? 'Saldo por cobrar' : 'Saldo pendiente'}
        </Typography>

        <Typography
          type="h1"
          weight="semibold"
          className="wrap-anywhere tabular-nums"
        >
          {formatCOPDecimal(remainingBalance)}
        </Typography>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <Typography type="body-sm" color="muted">
            {receivable ? 'Progreso del cobro' : 'Progreso del pago'}
          </Typography>

          <Typography type="body-sm" weight="medium" className="tabular-nums">
            {progress === null
              ? 'No disponible'
              : `${progress.toLocaleString('es-CO', {
                  maximumFractionDigits: 2,
                })} %`}
          </Typography>
        </div>

        {progress !== null && <AccountProgress value={progress} />}
      </div>

      <dl className="mt-auto grid min-w-0 grid-cols-2 gap-4 border-t border-border pt-4">
        <div className="min-w-0 space-y-1">
          <dt className="typography--body-xs text-muted">
            {receivable ? 'Total cobrado' : 'Total pagado'}
          </dt>

          <dd className="typography--h4 font-semibold wrap-anywhere tabular-nums">
            {formatCOPDecimal(paidAmount)}
          </dd>
        </div>

        <div className="min-w-0 space-y-1">
          <dt className="typography--body-xs text-muted">Importe original</dt>

          <dd className="typography--h4 font-semibold wrap-anywhere tabular-nums">
            {formatCOPDecimal(initialAmount)}
          </dd>
        </div>
      </dl>
    </section>
  );
};
