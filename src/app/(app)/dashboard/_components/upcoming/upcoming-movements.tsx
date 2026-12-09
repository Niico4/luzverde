import { Typography } from '@heroui/react';
import {
  IconArrowDownLeft,
  IconArrowUpRight,
  IconChevronRight,
} from '@tabler/icons-react';
import Link from 'next/link';

import { cn } from '@/lib/cn';
import { daysBetween, formatDateCompact, parseISODate } from '@/lib/dates';
import { formatCOP } from '@/lib/money';
import type { AgendaEntry } from '@/modules/finance/agenda-contracts';
import {
  UPCOMING_DAYS,
  type UpcomingMovementsData,
} from '@/modules/finance/pending-movements';

import { DashboardEmptyState } from '../dashboard-empty-state';
import { MovementList } from '../movement-list';
import { UpcomingMovementsModal } from './upcoming-movements-modal';

const PREVIEW_LIMIT = 3;

const month = new Intl.DateTimeFormat('es-CO', {
  month: 'short',
  timeZone: 'UTC',
});

interface UpcomingMovementsProps {
  today: string;
  movements: UpcomingMovementsData;
}

interface UpcomingMovementListProps {
  today: string;
  entries: readonly AgendaEntry[];
}

const UpcomingMovementsByDate = ({
  today,
  entries,
}: UpcomingMovementListProps) => {
  const groups = new Map<string, AgendaEntry[]>();

  for (const entry of entries) {
    const group = groups.get(entry.date);

    if (group) {
      group.push(entry);
    } else {
      groups.set(entry.date, [entry]);
    }
  }

  return (
    <div className="space-y-5">
      {[...groups].map(([date, movements]) => {
        const days = daysBetween(today, date);
        const isTomorrow = days === 1;

        return (
          <section key={date}>
            <h3
              className={cn(
                'typography typography--h3 flex flex-wrap items-center justify-between gap-2 rounded-md px-3 py-2',
                isTomorrow
                  ? 'bg-amber-50 text-amber-800'
                  : 'bg-neutral-100 text-neutral-700',
              )}
            >
              <span>{isTomorrow ? 'Mañana' : `En ${days} días`}</span>

              <time
                dateTime={date}
                className="typography typography--body-xs font-medium text-inherit"
              >
                {formatDateCompact(date)}
              </time>
            </h3>

            <MovementList entries={movements} prefetch={false} />
          </section>
        );
      })}
    </div>
  );
};

const UpcomingMovementList = ({
  today,
  entries,
}: UpcomingMovementListProps) => {
  return (
    <ul className="divide-border divide-y">
      {entries.map((entry) => {
        const days = daysBetween(today, entry.date);
        const isTomorrow = days === 1;
        const isInflow = entry.type !== 'Pago';

        const DirectionIcon = isInflow ? IconArrowDownLeft : IconArrowUpRight;

        return (
          <li
            key={`${entry.type}-${entry.id}`}
            className="py-1.5 first:pt-0 last:pb-0"
          >
            <Link
              href={entry.href}
              prefetch={false}
              className="group hover:bg-accent/5 active:bg-accent/10 focus-visible:outline-accent flex min-h-12 items-center gap-3 rounded-lg px-2.5 py-3 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <time
                dateTime={entry.date}
                className={cn(
                  'flex min-h-12 w-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-md py-1',
                  isTomorrow
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-neutral-100 text-neutral-700',
                )}
              >
                <span className="text-lg leading-none font-semibold tabular-nums">
                  {Number(entry.date.slice(-2))}
                </span>

                <span className="typography typography--body-xs text-inherit">
                  {month.format(parseISODate(entry.date))}
                </span>
              </time>

              <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <div className="min-w-0 flex-[1_1_9rem] space-y-1">
                  <Typography
                    type="body-xs"
                    className={
                      isTomorrow ? 'font-medium text-amber-800' : 'text-muted'
                    }
                  >
                    {isTomorrow ? 'Mañana' : `En ${days} días`}
                  </Typography>

                  <Typography
                    type="body-sm"
                    weight="semibold"
                    className="wrap-break-word text-neutral-700"
                  >
                    {entry.title}
                  </Typography>

                  <Typography type="body-xs" color="muted">
                    {entry.type} · {entry.description}
                  </Typography>
                </div>

                <span
                  className={cn(
                    'inline-flex max-w-full min-w-0 items-center gap-1.5 text-sm font-semibold tabular-nums',
                    isInflow ? 'text-inflow' : 'text-outflow',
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
                className="text-muted shrink-0 transition-transform motion-safe:group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
};

export const UpcomingMovements = ({
  today,
  movements,
}: UpcomingMovementsProps) => {
  const { start, end, entries } = movements;

  const hasMore = entries.length > PREVIEW_LIMIT;
  const preview = hasMore ? entries.slice(0, PREVIEW_LIMIT) : entries;

  const period = `${formatDateCompact(start)} – ${formatDateCompact(end)}`;

  return (
    <section
      aria-labelledby="upcoming-movements"
      className="flex min-w-0 flex-1 flex-col"
    >
      <header className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <Typography type="h2" id="upcoming-movements">
          Próximos {UPCOMING_DAYS} días
        </Typography>

        <Typography type="body-sm" color="muted">
          {period}
        </Typography>
      </header>

      {entries.length > 0 ? (
        <UpcomingMovementList today={today} entries={preview} />
      ) : (
        <DashboardEmptyState
          className="flex-1"
          title="Nada pendiente por ahora"
          description="No tienes compromisos previstos para los próximos siete días."
        />
      )}

      {hasMore && (
        <div className="mt-auto">
          <UpcomingMovementsModal count={entries.length} period={period}>
            <UpcomingMovementsByDate today={today} entries={entries} />
          </UpcomingMovementsModal>
        </div>
      )}
    </section>
  );
};
