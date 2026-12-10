import { Typography } from '@heroui/react';
import {
  IconAlertCircle,
  IconArrowDownLeft,
  IconArrowUpRight,
  IconChevronRight,
  IconClock,
} from '@tabler/icons-react';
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
        const isPayment = entry.type === 'Pago';

        const DirectionIcon = isPayment ? IconArrowUpRight : IconArrowDownLeft;

        return (
          <li key={`${entry.type}-${entry.id}`}>
            <Link
              href={entry.href}
              prefetch={false}
              className="group hover:bg-accent/5 active:bg-accent/10 flex min-h-12 items-center gap-3 rounded-lg px-2 py-3 transition-colors"
            >
              <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <div className="min-w-0 flex-[1_1_10rem] space-y-1">
                  <p className="typography typography--body-sm font-semibold wrap-break-word text-neutral-700">
                    {entry.title}
                  </p>

                  <p className="typography typography--body-xs text-muted">
                    {entry.description} · Venció el {formatDateLong(entry.date)}
                  </p>

                  <span
                    className={cn(
                      'typography typography--body-xs inline-flex w-fit items-center gap-1 rounded-md px-2 py-1 font-medium',
                      isPayment
                        ? 'bg-danger/5 text-error'
                        : 'bg-amber-50 text-amber-800',
                    )}
                  >
                    <IconClock size={13} aria-hidden="true" />
                    {days} {days === 1 ? 'día' : 'días'} de atraso
                  </span>
                </div>

                <span
                  className={cn(
                    'inline-flex max-w-full min-w-0 items-center gap-1.5 text-sm font-semibold tabular-nums',
                    isPayment ? 'text-outflow' : 'text-inflow',
                  )}
                >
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
                className="text-muted shrink-0 transition-transform motion-safe:group-hover:translate-x-0.5"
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

  const Icon = isPayment ? IconAlertCircle : IconClock;

  return (
    <section
      aria-labelledby={id}
      className={cn(
        'flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg p-4',
        isPayment ? 'bg-danger/5' : 'bg-amber-50',
      )}
    >
      <div className="flex min-w-0 flex-[1_1_12rem] items-center gap-3">
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-lg',
            isPayment
              ? 'bg-danger/10 text-error'
              : 'bg-amber-100 text-amber-800',
          )}
        >
          <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
        </span>

        <div className="min-w-0 space-y-1">
          <Typography
            type="h3"
            id={id}
            className={isPayment ? 'text-error' : 'text-amber-800'}
          >
            {title}
          </Typography>

          <p className="text-xl font-semibold tracking-tight wrap-anywhere text-neutral-800 tabular-nums">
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
