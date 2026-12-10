import { Typography } from '@heroui/react';
import {
  IconCashBanknoteMinus,
  IconCashBanknotePlus,
} from '@tabler/icons-react';

import { cn } from '@/lib/cn';
import { formatCOP } from '@/lib/money';

interface ObligationsSummaryProps {
  payable: string;
  receivable: string;
}

export const ObligationsSummary = ({
  payable,
  receivable,
}: ObligationsSummaryProps) => {
  const items = [
    {
      label: 'Total por pagar',
      amount: payable,
      description: 'Créditos y cuentas por pagar',
      Icon: IconCashBanknoteMinus,
      tone: 'text-outflow',
      surface: 'bg-outflow/10',
    },
    {
      label: 'Total por cobrar',
      amount: receivable,
      description: 'Cuentas pendientes de cobro',
      Icon: IconCashBanknotePlus,
      tone: 'text-inflow',
      surface: 'bg-inflow/10',
    },
  ];

  return (
    <section
      aria-labelledby="obligations-summary"
      className="@container min-w-0"
    >
      <header className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <Typography type="h2" id="obligations-summary">
          Tus obligaciones
        </Typography>

        <Typography type="body-xs" color="muted">
          Vencidas y futuras
        </Typography>
      </header>

      <dl className="grid gap-3 @min-[440px]:grid-cols-2">
        {items.map(({ label, amount, description, Icon, tone, surface }) => (
          <div key={label} className={cn('min-w-0 rounded-xl p-4', surface)}>
            <dt className="typography typography--body-sm flex items-center gap-2.5 font-medium text-neutral-700">
              <span
                className={cn(
                  'flex size-9 shrink-0 items-center justify-center rounded-lg',
                  surface,
                  tone,
                )}
              >
                <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
              </span>

              {label}
            </dt>

            <dd className="mt-3 space-y-1">
              <span
                className={cn(
                  'block text-2xl font-semibold tracking-tight wrap-anywhere tabular-nums',
                  tone,
                )}
              >
                {formatCOP(amount)}
              </span>

              <span className="typography typography--body-xs text-muted block">
                {description}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
};
