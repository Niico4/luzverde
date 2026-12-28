import { Typography } from '@heroui/react';
import {
  IconArrowDownLeft,
  IconArrowUpRight,
  IconCalendarClock,
  IconChevronRight,
} from '@tabler/icons-react';
import type { Route } from 'next';
import Link from 'next/link';

import { IllustratedEmptyState } from '@/components/illustrated-empty-state';
import { NavigationPendingHint } from '@/components/navigation-pending-hint';
import { cn } from '@/lib/cn';
import { daysBetween, formatDateCompact, parseISODate } from '@/lib/dates';
import { formatCOP } from '@/lib/money';
import type { AgendaEntry } from '@/modules/finance/agenda-contracts';
import type { MaintenanceStatus } from '@/modules/finance/maintenance-contracts';
import {
  UPCOMING_DAYS,
  type UpcomingMovementsData,
} from '@/modules/finance/pending-movements';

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
  maintenanceStatus: MaintenanceStatus;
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
                'typography--body-sm flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 font-medium tabular-nums',
                isTomorrow
                  ? 'bg-amber-100 text-amber-600'
                  : 'bg-background text-foreground',
              )}
            >
              <span>{isTomorrow ? 'Mañana' : `En ${days} días`}</span>

              <time dateTime={date} className="typography--body-xs">
                {formatDateCompact(date)}
              </time>
            </h3>

            <MovementList entries={movements} />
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
    <ul className="@container divide-y divide-border">
      {entries.map((entry) => {
        const days = daysBetween(today, entry.date);
        const isTomorrow = days === 1;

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
              <time
                dateTime={entry.date}
                className={cn(
                  'flex min-h-14 w-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl py-2',
                  isTomorrow
                    ? 'bg-amber-100 text-amber-600'
                    : 'bg-background text-foreground',
                )}
              >
                <span className="typography--h2 font-semibold tabular-nums">
                  {Number(entry.date.slice(-2))}
                </span>

                <span className="typography--body-xs">
                  {month.format(parseISODate(entry.date))}
                </span>
              </time>

              <div className="grid min-w-0 flex-1 grid-cols-1 items-center gap-x-3 gap-y-1.5 @min-[480px]:grid-cols-[minmax(0,1fr)_auto]">
                <div className="min-w-0 space-y-1">
                  <p className="typography--body-sm font-medium wrap-break-word text-foreground">
                    {entry.title}
                  </p>

                  <p className="typography--body-xs flex items-start gap-1 text-muted tabular-nums">
                    <DirectionIcon
                      size={14}
                      strokeWidth={1.75}
                      className="mt-0.5 shrink-0"
                      aria-hidden="true"
                    />

                    <span className="min-w-0 wrap-break-word">
                      {entry.type} · {entry.description}
                    </span>
                  </p>

                  <p
                    className={cn(
                      'typography--body-xs tabular-nums',
                      isTomorrow ? 'font-medium text-amber-600' : 'text-muted',
                    )}
                  >
                    {isTomorrow ? 'Mañana' : `En ${days} días`}
                  </p>
                </div>

                <span className="typography--body-sm max-w-full min-w-0 font-semibold wrap-anywhere text-foreground tabular-nums @min-[480px]:max-w-40 @min-[480px]:text-right">
                  {formatCOP(entry.amount)}
                </span>
              </div>

              <IconChevronRight
                size={16}
                strokeWidth={1.75}
                className="shrink-0 text-muted motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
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
  maintenanceStatus,
}: UpcomingMovementsProps) => {
  const { start, end, entries } = movements;

  const isUnconfirmed = maintenanceStatus === 'unconfirmed';

  const hasMore = entries.length > PREVIEW_LIMIT;
  const preview = hasMore ? entries.slice(0, PREVIEW_LIMIT) : entries;

  const period = `${formatDateCompact(start)} – ${formatDateCompact(end)}`;

  return (
    <section
      aria-labelledby="upcoming-movements"
      className="flex min-w-0 flex-col gap-4"
    >
      <header className="flex min-w-0 items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <Typography
            type="h2"
            id="upcoming-movements"
            className="font-semibold tabular-nums"
          >
            Próximos {UPCOMING_DAYS} días
          </Typography>

          <p className="typography--body-xs text-muted tabular-nums">
            {period}
          </p>

          {isUnconfirmed && entries.length > 0 && (
            <p className="typography--body-xs font-medium text-amber-600">
              Podrían faltar ingresos previstos.
            </p>
          )}
        </div>

        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-background text-muted">
          <IconCalendarClock size={22} strokeWidth={1.75} aria-hidden="true" />
        </span>
      </header>

      {entries.length > 0 ? (
        <UpcomingMovementList today={today} entries={preview} />
      ) : (
        <IllustratedEmptyState
          icon={IconCalendarClock}
          title={
            isUnconfirmed
              ? 'Sin movimientos para mostrar'
              : 'Nada pendiente por ahora'
          }
          description={
            isUnconfirmed
              ? 'Podrían faltar ingresos previstos. No pudimos confirmar la actualización.'
              : 'No tienes compromisos previstos para los próximos siete días.'
          }
        />
      )}

      {hasMore && (
        <div className="mt-auto border-t border-border pt-2">
          <UpcomingMovementsModal
            count={entries.length}
            period={period}
            maintenanceStatus={maintenanceStatus}
          >
            <UpcomingMovementsByDate today={today} entries={entries} />
          </UpcomingMovementsModal>
        </div>
      )}
    </section>
  );
};
