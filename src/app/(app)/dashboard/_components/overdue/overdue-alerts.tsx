import { Typography } from '@heroui/react';
import {
  IconAlertCircle,
  IconArrowDownLeft,
  IconArrowUpRight,
  IconChevronRight,
} from '@tabler/icons-react';
import type { Route } from 'next';
import Link from 'next/link';

import { cn } from '@/lib/cn';
import { daysBetween, formatDateLong } from '@/lib/dates';
import { formatCOP, roundMoney, sumMoney } from '@/lib/money';
import type { AgendaEntry } from '@/modules/finance/agenda-contracts';

import { OverdueModal } from './overdue-modal';

interface OverdueListProps {
  today: string;
  entries: readonly AgendaEntry[];
}

interface OverdueGroupProps extends OverdueListProps {
  type: 'Pago' | 'Cobro';
}

const OverdueList = ({ today, entries }: OverdueListProps) => {
  return (
    <ul className="divide-border divide-y">
      {entries.map((entry) => {
        const days = daysBetween(entry.date, today);

        const DirectionIcon =
          entry.type === 'Pago' ? IconArrowUpRight : IconArrowDownLeft;

        return (
          <li key={`${entry.type}-${entry.id}`}>
            <Link
              href={entry.href as Route}
              prefetch={false}
              className="group hover:bg-default active:bg-default flex min-h-12 items-center gap-3 rounded-lg px-2 py-3 motion-safe:transition-colors"
            >
              <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <div className="min-w-0 flex-[1_1_10rem] space-y-1">
                  <p className="typography--body-sm text-foreground font-semibold wrap-break-word">
                    {entry.title}
                  </p>

                  <p className="typography--body-xs text-muted">
                    {entry.description} · Venció el {formatDateLong(entry.date)}
                  </p>

                  <span className="typography--body-xs bg-danger-soft text-danger-soft-foreground inline-flex w-fit items-center gap-1 rounded-md px-2 py-1 font-medium">
                    <IconAlertCircle
                      size={13}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    {days} {days === 1 ? 'día' : 'días'} de atraso
                  </span>
                </div>

                <span className="text-foreground inline-flex max-w-full min-w-0 items-center gap-1.5 text-sm font-semibold tabular-nums">
                  <DirectionIcon
                    size={15}
                    strokeWidth={1.75}
                    className="shrink-0"
                    aria-hidden="true"
                  />

                  <span className="min-w-0 wrap-anywhere">
                    {formatCOP(entry.amount)}
                  </span>
                </span>
              </div>

              <IconChevronRight
                size={15}
                aria-hidden="true"
                className="text-muted shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
};

const OverdueGroup = ({ today, entries, type }: OverdueGroupProps) => {
  const isPayment = type === 'Pago';
  const id = isPayment ? 'overdue-payments' : 'overdue-collections';

  const orderedEntries = [...entries].sort((a, b) =>
    a.date.localeCompare(b.date),
  );

  const count = orderedEntries.length;
  const noun = isPayment ? 'pago' : 'cobro';

  const title =
    count === 1 ? `1 ${noun} vencido` : `${count} ${noun}s vencidos`;

  const totalLabel = isPayment
    ? 'Total vencido por pagar'
    : 'Total vencido por cobrar';

  const total = formatCOP(
    roundMoney(sumMoney(orderedEntries, (entry) => entry.amount)).toFixed(2),
  );

  return (
    <section
      aria-labelledby={id}
      className="bg-danger-soft flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg p-4"
    >
      <div className="flex min-w-0 flex-[1_1_12rem] items-center gap-3">
        <span className="bg-surface text-danger-soft-foreground flex size-10 shrink-0 items-center justify-center rounded-lg">
          <IconAlertCircle size={22} strokeWidth={1.75} aria-hidden="true" />
        </span>

        <div className="min-w-0 space-y-1">
          <Typography type="h3" id={id} className="text-danger-soft-foreground">
            {title}
          </Typography>

          <p className="text-foreground text-xl font-semibold tracking-tight wrap-anywhere tabular-nums">
            <span className="sr-only">{totalLabel}: </span>
            {total}
          </p>
        </div>
      </div>

      <div className="ml-auto shrink-0">
        <OverdueModal
          type={type}
          title={title}
          totalLabel={totalLabel}
          total={total}
        >
          <OverdueList today={today} entries={orderedEntries} />
        </OverdueModal>
      </div>
    </section>
  );
};

export const OverdueAlerts = ({ today, entries }: OverdueListProps) => {
  const payments = entries.filter(
    (entry) => entry.overdue && entry.type === 'Pago',
  );

  const collections = entries.filter(
    (entry) => entry.overdue && entry.type === 'Cobro',
  );

  if (!payments.length && !collections.length) return null;

  const hasBoth = payments.length > 0 && collections.length > 0;

  return (
    <section aria-labelledby="overdue-heading" className="@container space-y-3">
      <Typography type="h2" id="overdue-heading">
        Requiere tu atención
      </Typography>

      <div
        className={cn(
          'grid min-w-0 gap-3',
          hasBoth && '@min-[600px]:grid-cols-2',
        )}
      >
        {payments.length > 0 && (
          <OverdueGroup today={today} entries={payments} type="Pago" />
        )}

        {collections.length > 0 && (
          <OverdueGroup today={today} entries={collections} type="Cobro" />
        )}
      </div>
    </section>
  );
};
