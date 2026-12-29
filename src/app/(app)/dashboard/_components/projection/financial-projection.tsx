import { Typography } from '@heroui/react';
import {
  IconArrowDownLeft,
  IconArrowRight,
  IconArrowUpRight,
} from '@tabler/icons-react';
import Link from 'next/link';

import { PendingLinkIcon } from '@/components/pending-link-icon';
import { formatDateCompact } from '@/lib/dates';
import { formatCOP } from '@/lib/money';
import type { MaintenanceStatus } from '@/modules/finance/maintenance-contracts';
import type { FinancialProjectionData } from '@/modules/finance/pending-movements';

import { FinancialProjectionChart } from './financial-projection-chart';

interface FinancialProjectionProps {
  projection: FinancialProjectionData;
  maintenanceStatus: MaintenanceStatus;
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
  maintenanceStatus,
}: FinancialProjectionProps) => {
  const { start, end, payable, receivable, weeks } = projection;

  const showReceivable = maintenanceStatus === 'succeeded';

  return (
    <section
      aria-labelledby="financial-projection"
      className="flex min-w-0 flex-1 flex-col gap-4"
    >
      <header className="space-y-1">
        <Typography
          type="h2"
          id="financial-projection"
          className="font-semibold"
        >
          Próximas 4 semanas
        </Typography>

        <p className="typography--body-xs text-muted tabular-nums">
          {formatPeriod(start, end)} · Pendientes en COP
        </p>
      </header>

      <dl className="grid grid-cols-2 gap-3">
        <div className="min-w-0 space-y-2">
          <dt className="typography--body-sm flex items-center gap-1.5 font-medium text-muted">
            <IconArrowUpRight size={18} strokeWidth={1.75} aria-hidden="true" />
            Por pagar
          </dt>

          <dd className="text-xl font-semibold tracking-tight wrap-anywhere text-foreground tabular-nums @min-[420px]:text-2xl">
            {formatCOP(payable)}
          </dd>
        </div>

        <div className="min-w-0 space-y-2 border-l border-border pl-3">
          <dt className="typography--body-sm flex items-center gap-1.5 font-medium text-muted">
            <IconArrowDownLeft
              size={18}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            Por recibir
          </dt>

          <dd className="space-y-1">
            <p className="text-xl font-semibold tracking-tight wrap-anywhere text-foreground tabular-nums @min-[420px]:text-2xl">
              {showReceivable ? (
                formatCOP(receivable)
              ) : (
                <span aria-hidden="true">—</span>
              )}
            </p>

            {!showReceivable && (
              <p className="typography--body-xs font-medium text-amber-600">
                Sin confirmar
              </p>
            )}
          </dd>
        </div>
      </dl>

      <div className="flex min-w-0 flex-1 flex-col pt-2">
        <FinancialProjectionChart
          weeks={weeks}
          maintenanceStatus={maintenanceStatus}
        />
      </div>

      <div className="mt-auto border-t border-border pt-2">
        <Link
          href="/dashboard/metrics"
          prefetch={false}
          className="group relative flex min-h-11 items-center justify-between gap-3 rounded-xl px-2 py-2 text-sm font-medium text-accent hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-default motion-safe:transition-colors"
        >
          Ver panorama financiero
          <PendingLinkIcon className="size-4.5">
            <IconArrowRight
              size={18}
              strokeWidth={1.75}
              className="motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
            />
          </PendingLinkIcon>
        </Link>
      </div>
    </section>
  );
};
