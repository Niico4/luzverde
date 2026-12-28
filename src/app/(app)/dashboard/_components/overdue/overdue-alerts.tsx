import { Typography } from '@heroui/react';
import {
  IconAlertCircle,
  IconArrowDownLeft,
  IconArrowUpRight,
  IconChevronRight,
} from '@tabler/icons-react';
import type { Route } from 'next';
import Link from 'next/link';

import { NavigationPendingHint } from '@/components/navigation-pending-hint';
import { cn } from '@/lib/cn';
import { daysBetween, formatDateLong } from '@/lib/dates';
import { formatCOP, sumMoney } from '@/lib/money';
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
    <ul className="@container divide-y divide-border">
      {entries.map((entry) => {
        const days = daysBetween(entry.date, today);

        const DirectionIcon =
          entry.type === 'Pago' ? IconArrowUpRight : IconArrowDownLeft;

        return (
          <li key={`${entry.type}-${entry.id}`}>
            <Link
              href={entry.href as Route}
              prefetch={false}
              className="group relative flex min-h-16 items-center gap-3 rounded-xl px-2 py-3 hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-default motion-safe:transition-colors"
            >
              <NavigationPendingHint />
              <div className="grid min-w-0 flex-1 grid-cols-1 items-center gap-x-3 gap-y-2 @min-[480px]:grid-cols-[minmax(0,1fr)_auto]">
                <div className="min-w-0 space-y-1">
                  <p className="typography--body-sm font-medium wrap-break-word text-foreground">
                    {entry.title}
                  </p>

                  <p className="typography--body-xs wrap-break-word text-muted tabular-nums">
                    {entry.description} · Venció el {formatDateLong(entry.date)}
                  </p>

                  <span className="typography--body-xs inline-flex items-center gap-1.5 font-medium text-red-600 tabular-nums">
                    <IconAlertCircle
                      size={14}
                      strokeWidth={1.75}
                      className="shrink-0"
                      aria-hidden="true"
                    />
                    {days} {days === 1 ? 'día' : 'días'} de atraso
                  </span>
                </div>

                <span className="typography--body-sm inline-flex max-w-full min-w-0 items-center gap-1.5 font-semibold text-foreground tabular-nums @min-[480px]:max-w-40 @min-[480px]:justify-end @min-[480px]:text-right">
                  <DirectionIcon
                    size={15}
                    strokeWidth={1.75}
                    className="shrink-0 text-muted"
                    aria-hidden="true"
                  />

                  <span className="min-w-0 wrap-anywhere">
                    {formatCOP(entry.amount)}
                  </span>
                </span>
              </div>

              <IconChevronRight
                size={16}
                strokeWidth={1.75}
                aria-hidden="true"
                className="shrink-0 text-muted motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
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

  const total = formatCOP(sumMoney(orderedEntries, (entry) => entry.amount));

  return (
    <section
      aria-labelledby={id}
      className="flex min-w-0 flex-wrap items-center justify-between gap-3 p-4"
    >
      <div className="min-w-0 flex-1 space-y-1">
        <h3
          id={id}
          className="typography--body-xs font-medium text-red-600 tabular-nums"
        >
          {title}
        </h3>

        <p className="text-xl font-semibold tracking-tight wrap-anywhere text-foreground tabular-nums">
          <span className="sr-only">{totalLabel}: </span>
          {total}
        </p>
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

  const count = payments.length + collections.length;

  if (!count) return null;

  const hasBoth = payments.length > 0 && collections.length > 0;

  return (
    <section
      aria-labelledby="overdue-heading"
      className="@container min-w-0 rounded-2xl border border-border bg-surface"
    >
      <div
        className={cn(
          'grid min-w-0',
          hasBoth
            ? '@min-[960px]:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]'
            : '@min-[600px]:grid-cols-2',
        )}
      >
        <header className="flex min-w-0 items-center gap-3 p-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-danger-soft text-red-600">
            <IconAlertCircle size={23} strokeWidth={1.75} aria-hidden="true" />
          </span>

          <div className="min-w-0 space-y-1">
            <Typography
              type="h2"
              id="overdue-heading"
              className="font-semibold"
            >
              Requiere tu atención
            </Typography>

            <p className="typography--body-xs text-muted tabular-nums">
              {count === 1
                ? '1 compromiso vencido'
                : `${count} compromisos vencidos`}
            </p>
          </div>
        </header>

        <div
          className={cn(
            'grid min-w-0 border-t border-border',
            hasBoth
              ? 'divide-y divide-border @min-[600px]:grid-cols-2 @min-[600px]:divide-x @min-[600px]:divide-y-0 @min-[960px]:border-t-0 @min-[960px]:border-l'
              : '@min-[600px]:border-t-0 @min-[600px]:border-l',
          )}
        >
          {payments.length > 0 && (
            <OverdueGroup today={today} entries={payments} type="Pago" />
          )}

          {collections.length > 0 && (
            <OverdueGroup today={today} entries={collections} type="Cobro" />
          )}
        </div>
      </div>
    </section>
  );
};
