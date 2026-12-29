import { Typography } from '@heroui/react';
import {
  IconArrowDownLeft,
  IconArrowRight,
  IconArrowUpRight,
} from '@tabler/icons-react';
import Link from 'next/link';

import { PendingLinkIcon } from '@/components/pending-link-icon';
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
      Icon: IconArrowUpRight,
    },
    {
      label: 'Total por cobrar',
      amount: receivable,
      Icon: IconArrowDownLeft,
    },
  ];

  return (
    <section
      aria-labelledby="obligations-summary"
      className="@container flex min-w-0 flex-col gap-4"
    >
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="space-y-1">
          <Typography
            type="h2"
            id="obligations-summary"
            className="font-semibold"
          >
            Tus obligaciones
          </Typography>

          <p className="typography--body-xs text-muted">Vencidas y futuras</p>
        </div>

        <Link
          href="/obligations"
          prefetch={false}
          className="group relative inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-2 text-sm font-medium text-accent hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-default motion-safe:transition-colors"
        >
          Ver obligaciones
          <PendingLinkIcon className="size-4.25">
            <IconArrowRight
              size={17}
              strokeWidth={1.75}
              className="motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
            />
          </PendingLinkIcon>
        </Link>
      </header>

      <dl className="grid grid-cols-1 gap-4 @min-[720px]:gap-6 @xs:grid-cols-2">
        {items.map(({ label, amount, Icon }) => (
          <div
            key={label}
            className="relative min-w-0 space-y-1.5 @min-[520px]:pl-14"
          >
            <dt className="typography--body-sm flex items-center gap-1.5 font-medium text-muted">
              <span className="flex shrink-0 items-center justify-center text-muted @min-[520px]:absolute @min-[520px]:top-1/2 @min-[520px]:left-0 @min-[520px]:size-11 @min-[520px]:-translate-y-1/2 @min-[520px]:rounded-xl @min-[520px]:bg-background">
                <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
              </span>

              {label}
            </dt>

            <dd className="text-lg font-semibold tracking-tight wrap-anywhere text-foreground tabular-nums @min-[520px]:text-2xl @min-[960px]:text-3xl">
              {formatCOP(amount)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
};
