'use client';

import { Button, Modal, Typography } from '@heroui/react';
import { IconAlertCircle, IconArrowRight } from '@tabler/icons-react';
import { useEffect, useState } from 'react';

import { formatDateLong } from '@/lib/dates';
import {
  type AgendaWeek,
  agendaWeekSchema,
  getAgendaMonday,
} from '@/modules/finance/agenda-contracts';

import { DashboardEmptyState } from '../dashboard-empty-state';
import { MovementList } from '../movement-list';
import { WeeklyCalendar } from './weekly-calendar';

const MAX_CACHED_WEEKS = 8;
const LOADING_DELAY_MS = 150;
const PREVIEW_LIMIT = 3;

interface WeeklyAgendaProps {
  today: string;
  initialWeeks: readonly AgendaWeek[];
}

interface WeekCache {
  source: readonly AgendaWeek[];
  weeks: Map<string, AgendaWeek>;
  failedWeek: string | null;
}

interface ResolvedDay {
  source: readonly AgendaWeek[];
  date: string;
  week: AgendaWeek;
}

interface AgendaSelection {
  selected: string;
  previous: ResolvedDay | null;
}

const AgendaLoading = ({ date }: { date: string }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setVisible(true);
    }, LOADING_DELAY_MS);

    return () => clearTimeout(timeout);
  }, []);

  return (
    <p
      role="status"
      className={visible ? 'typography--body-sm text-muted mt-3' : 'sr-only'}
    >
      Consultando movimientos del {formatDateLong(date)}…
    </p>
  );
};

export const WeeklyAgenda = ({ today, initialWeeks }: WeeklyAgendaProps) => {
  const [{ selected, previous }, setSelection] = useState<AgendaSelection>({
    selected: today,
    previous: null,
  });

  const [cache, setCache] = useState<WeekCache>(() => ({
    source: initialWeeks,
    weeks: new Map(),
    failedWeek: null,
  }));

  const monday = getAgendaMonday(selected);
  const currentCache = cache.source === initialWeeks ? cache : null;

  const week =
    initialWeeks.find((week) => week.monday === monday) ??
    currentCache?.weeks.get(monday) ??
    null;

  const hasError = !week && currentCache?.failedWeek === monday;
  const isPending = !week && !hasError;

  const todayWeek = initialWeeks.find(
    (week) => week.monday === getAgendaMonday(today),
  );

  const resolvedDay: ResolvedDay | null = week
    ? {
        source: initialWeeks,
        date: selected,
        week,
      }
    : null;

  const previousDay = previous?.source === initialWeeks ? previous : null;

  const initialDay: ResolvedDay | null = todayWeek
    ? {
        source: initialWeeks,
        date: today,
        week: todayWeek,
      }
    : null;

  const displayedDay = resolvedDay ?? previousDay ?? initialDay;

  const displayedDate = displayedDay?.date ?? selected;
  const entries = displayedDay?.week.byDate[displayedDate] ?? [];

  const movementCount = entries.length;
  const hasMoreMovements = movementCount > PREVIEW_LIMIT;

  const previewEntries = hasMoreMovements
    ? entries.slice(0, PREVIEW_LIMIT)
    : entries;

  const displayedDateLabel = formatDateLong(displayedDate);

  const movementLabel = `${movementCount} movimiento${
    movementCount === 1 ? '' : 's'
  }`;

  const daysWithMovements = new Set(
    Object.entries(week?.byDate ?? {})
      .filter(([, entries]) => entries.length > 0)
      .map(([date]) => date),
  );

  const selectDate = (date: string) => {
    setSelection((current) => {
      if (current.selected === date) return current;

      return {
        selected: date,
        previous: displayedDay,
      };
    });
  };

  useEffect(() => {
    if (week || hasError) return;

    const controller = new AbortController();

    const loadWeek = async () => {
      try {
        const response = await fetch(`/api/agenda?week=${monday}`, {
          signal: controller.signal,
          cache: 'no-store',
        });

        if (!response.ok) {
          throw new Error('No se pudo cargar la semana.');
        }

        const data = agendaWeekSchema.parse(await response.json());

        if (data.monday !== monday) {
          throw new Error('La semana recibida no coincide.');
        }

        if (controller.signal.aborted) return;

        setCache((previous) => {
          const weeks = new Map<string, AgendaWeek>(
            previous.source === initialWeeks ? previous.weeks : undefined,
          );

          weeks.set(monday, data);

          if (weeks.size > MAX_CACHED_WEEKS) {
            const oldestWeek = weeks.keys().next().value;

            if (oldestWeek !== undefined) {
              weeks.delete(oldestWeek);
            }
          }

          return {
            source: initialWeeks,
            weeks,
            failedWeek: null,
          };
        });
      } catch {
        if (controller.signal.aborted) return;

        setCache((previous) => ({
          source: initialWeeks,
          weeks:
            previous.source === initialWeeks
              ? previous.weeks
              : new Map<string, AgendaWeek>(),
          failedWeek: monday,
        }));
      }
    };

    void loadWeek();

    return () => controller.abort();
  }, [monday, week, hasError, initialWeeks]);

  const retry = () => {
    setCache((previous) => ({
      ...previous,
      failedWeek: null,
    }));
  };

  return (
    <section
      aria-label="Agenda semanal"
      className="bg-background grid min-w-0 items-stretch gap-3 rounded-3xl p-2 @min-[540px]:p-4 @min-[840px]:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] @min-[840px]:gap-6 @min-[1120px]:p-6"
    >
      <div className="@container flex min-w-0 flex-col">
        <WeeklyCalendar
          today={today}
          selected={selected}
          daysWithMovements={daysWithMovements}
          isPending={isPending}
          onSelectDate={selectDate}
        />
      </div>

      <section
        aria-labelledby="agenda-day"
        className="bg-surface flex min-w-0 flex-col rounded-2xl p-4 @min-[840px]:min-h-84 @min-[840px]:px-6 @min-[840px]:py-5"
      >
        <div aria-busy={isPending} className="flex flex-1 flex-col">
          <div
            aria-live="polite"
            className="mb-2 flex flex-wrap items-baseline justify-between gap-2"
          >
            <Typography type="h3" id="agenda-day">
              {displayedDate === today ? 'Hoy · ' : ''}
              {displayedDateLabel}
            </Typography>

            {movementCount > 0 && (
              <span className="typography--body-xs bg-default text-default-foreground rounded-full px-2.5 py-1 font-medium">
                {movementLabel}
              </span>
            )}
          </div>

          {displayedDay &&
            (movementCount > 0 ? (
              <MovementList entries={previewEntries} />
            ) : (
              <DashboardEmptyState
                className="flex-1"
                title="Un día sin movimientos"
                description="No hay pagos, cobros ni ingresos para esta fecha."
              />
            ))}

          {hasMoreMovements && (
            <div className="mt-auto pt-3">
              <Modal>
                <Button
                  variant="ghost"
                  isDisabled={isPending}
                  className="text-accent w-full justify-between rounded-xl px-3 text-sm font-medium"
                >
                  Ver los {movementCount} movimientos
                  <IconArrowRight size={18} aria-hidden="true" />
                </Button>

                <Modal.Backdrop>
                  <Modal.Container placement="auto" scroll="inside" size="lg">
                    <Modal.Dialog>
                      <Modal.CloseTrigger aria-label="Cerrar" />

                      <Modal.Header className="pr-10">
                        <Modal.Heading className="typography--h2">
                          Movimientos del día
                        </Modal.Heading>

                        <p className="typography--body-sm text-muted">
                          {displayedDateLabel} · {movementLabel}
                        </p>
                      </Modal.Header>

                      <Modal.Body>
                        <MovementList entries={entries} />
                      </Modal.Body>
                    </Modal.Dialog>
                  </Modal.Container>
                </Modal.Backdrop>
              </Modal>
            </div>
          )}
        </div>

        {isPending && <AgendaLoading key={monday} date={selected} />}

        {hasError && (
          <div className="mt-3 space-y-3">
            <div
              role="alert"
              className="bg-danger-soft text-danger-soft-foreground flex items-start gap-2 rounded-xl p-3"
            >
              <IconAlertCircle
                size={18}
                strokeWidth={1.75}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />

              <p className="typography--body-sm">
                No pudimos cargar los movimientos de la semana seleccionada.
              </p>
            </div>

            <Button variant="outline" onPress={retry}>
              Reintentar
            </Button>
          </div>
        )}
      </section>
    </section>
  );
};
