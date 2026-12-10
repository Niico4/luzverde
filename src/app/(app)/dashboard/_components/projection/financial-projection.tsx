import { Typography } from '@heroui/react';
import {
  IconArrowDownLeft,
  IconArrowRight,
  IconArrowUpRight,
} from '@tabler/icons-react';
import Link from 'next/link';

import { formatDateCompact } from '@/lib/dates';
import { formatCOP } from '@/lib/money';
import type { FinancialProjectionData } from '@/modules/finance/pending-movements';

import { FinancialProjectionChart } from './financial-projection-chart';

interface FinancialProjectionProps {
  projection: FinancialProjectionData;
}

const formatPeriod = (start: string, end: string) => {
  const startYear = start.slice(0, 4);
  const endYear = end.slice(0, 4);

  return startYear === endYear
    ? `${formatDateCompact(start)} – ${formatDateCompact(end)} ${endYear}`
    : `${formatDateCompact(start)} ${startYear} – ${formatDateCompact(end)} ${endYear}`;
};

export const FinancialProjection = ({
  projection,
}: FinancialProjectionProps) => {
  const { start, end, payable, receivable, weeks } = projection;

  return (
    <section
      aria-labelledby="financial-projection"
      className="flex min-w-0 flex-1 flex-col"
    >
      <header>
        <Typography type="h2" id="financial-projection">
          Próximas 4 semanas
        </Typography>

        <Typography type="body-sm" color="muted" className="mt-1">
          {formatPeriod(start, end)} · Pendientes en COP
        </Typography>
      </header>

      <dl className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-4">
        <div className="min-w-0">
          <dt className="typography typography--body-sm flex items-center gap-1.5 font-medium text-neutral-700">
            <IconArrowUpRight
              size={17}
              strokeWidth={1.75}
              className="text-outflow"
              aria-hidden="true"
            />
            Por pagar
          </dt>

          <dd className="text-outflow mt-1 text-2xl font-semibold tracking-tight wrap-anywhere tabular-nums">
            {formatCOP(payable)}
          </dd>
        </div>

        <div className="min-w-0">
          <dt className="typography typography--body-sm flex items-center gap-1.5 font-medium text-neutral-700">
            <IconArrowDownLeft
              size={17}
              strokeWidth={1.75}
              className="text-inflow"
              aria-hidden="true"
            />
            Por recibir
          </dt>

          <dd className="text-inflow mt-1 text-2xl font-semibold tracking-tight wrap-anywhere tabular-nums">
            {formatCOP(receivable)}
          </dd>
        </div>
      </dl>

      <div className="mt-5 flex flex-1 flex-col">
        <FinancialProjectionChart weeks={weeks} />
      </div>

      <div className="border-border mt-4 border-t pt-2">
        <Link
          href="/dashboard/metrics"
          prefetch={false}
          className="group text-accent hover:bg-accent/5 active:bg-accent/10 flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors"
        >
          Ver panorama financiero
          <IconArrowRight
            size={18}
            aria-hidden="true"
            className="shrink-0 transition-transform motion-safe:group-hover:translate-x-0.5"
          />
        </Link>
      </div>
    </section>
  );
};
