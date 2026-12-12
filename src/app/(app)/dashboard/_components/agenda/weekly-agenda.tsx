'use client';

import { Button, Modal, Typography } from '@heroui/react';
import { IconAlertCircle, IconArrowRight } from '@tabler/icons-react';
import { useEffect, useState } from 'react';

import { formatDateLong } from '@/lib/dates';
import { useSignOut } from '@/modules/auth/auth-session-provider';
import {
  type AgendaWeek,
  agendaWeekResponseSchema,
  getAgendaMonday,
} from '@/modules/finance/agenda-contracts';
import type { MaintenanceStatus } from '@/modules/finance/maintenance-contracts';

import { DashboardEmptyState } from '../dashboard-empty-state';
import { MovementList } from '../movement-list';
import { WeeklyCalendar } from './weekly-calendar';

const MAX_CACHED_WEEKS = 8;
const LOADING_DELAY_MS = 150;
const PREVIEW_LIMIT = 3;

interface WeeklyAgendaProps {
  today: string;
  initialWeeks: readonly AgendaWeek[];
  maintenanceStatus: MaintenanceStatus;
}

type AgendaAuthorizationState =
  | 'initial'
  | 'recovered'
  | 'rejected'
  | 'retrying'
  | 'session-invalid';

interface WeekCache {
  source: readonly AgendaWeek[];
  sourceStatus: MaintenanceStatus;
  weeks: Map<string, AgendaWeek>;
  provisionalWeek: AgendaWeek | null;
  failedWeek: string | null;
  retryWeek: string | null;
}

interface ResolvedDay {
  source: readonly AgendaWeek[];
  sourceStatus: MaintenanceStatus;
  maintenanceStatus: MaintenanceStatus;
  date: string;
  week: AgendaWeek;
}

interface AgendaSelection {
  selected: string;
  previous: ResolvedDay | null;
}

const getWeekCache = (
  source: readonly AgendaWeek[],
  sourceStatus: MaintenanceStatus,
  cache?: WeekCache,
): WeekCache => {
  if (cache?.source === source && cache.sourceStatus === sourceStatus) {
    return cache;
  }

  return {
    source,
    sourceStatus,
    weeks: new Map(),
    provisionalWeek: null,
    failedWeek: null,
    retryWeek: null,
  };
};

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
      className={visible ? 'typography--body-sm mt-3 text-muted' : 'sr-only'}
    >
      Consultando movimientos del {formatDateLong(date)}…
    </p>
  );
};

export const WeeklyAgenda = ({
  today,
  initialWeeks,
  maintenanceStatus,
}: WeeklyAgendaProps) => {
  const { invalidateSession } = useSignOut();

  const [{ selected, previous }, setSelection] = useState<AgendaSelection>({
    selected: today,
    previous: null,
  });

  const [cache, setCache] = useState<WeekCache>(() =>
    getWeekCache(initialWeeks, maintenanceStatus),
  );

  const [authorization, setAuthorization] =
    useState<AgendaAuthorizationState>('initial');

  const canUseInitialWeeks = authorization === 'initial';
  const isAuthorized = canUseInitialWeeks || authorization === 'recovered';

  const monday = getAgendaMonday(selected);

  const currentCache = getWeekCache(initialWeeks, maintenanceStatus, cache);

  // Once rejected, the original snapshot is not trusted again in this mount.
  const initialWeek = canUseInitialWeeks
    ? initialWeeks.find((week) => week.monday === monday)
    : undefined;

  const confirmedWeek =
    currentCache.weeks.get(monday) ??
    (maintenanceStatus === 'succeeded' ? initialWeek : undefined);

  const provisionalWeek =
    currentCache.provisionalWeek?.monday === monday
      ? currentCache.provisionalWeek
      : initialWeek;

  const week = confirmedWeek ?? provisionalWeek ?? null;

  const hasError = currentCache.failedWeek === monday;

  const isPending =
    authorization === 'retrying' ||
    (isAuthorized && !hasError && (!week || currentCache.retryWeek === monday));

  const todayWeek = canUseInitialWeeks
    ? initialWeeks.find((week) => week.monday === getAgendaMonday(today))
    : undefined;

  const resolvedDay: ResolvedDay | null = week
    ? {
        source: initialWeeks,
        sourceStatus: maintenanceStatus,
        maintenanceStatus: confirmedWeek ? 'succeeded' : 'unconfirmed',
        date: selected,
        week,
      }
    : null;

  const previousDay =
    previous?.source === initialWeeks &&
    previous.sourceStatus === maintenanceStatus
      ? previous
      : null;

  const initialDay: ResolvedDay | null = todayWeek
    ? {
        source: initialWeeks,
        sourceStatus: maintenanceStatus,
        maintenanceStatus,
        date: today,
        week: todayWeek,
      }
    : null;

  const displayedDay = resolvedDay ?? previousDay ?? initialDay;

  const displayedDate = displayedDay?.date ?? selected;

  const entries = displayedDay?.week.byDate[displayedDate] ?? [];

  const isDisplayedUnconfirmed =
    displayedDay?.maintenanceStatus === 'unconfirmed';

  const movementCount = entries.length;

  const hasMoreMovements = movementCount > PREVIEW_LIMIT;

  const previewEntries = hasMoreMovements
    ? entries.slice(0, PREVIEW_LIMIT)
    : entries;

  const displayedDateLabel = formatDateLong(displayedDate);

  const movementLabel = `${movementCount} movimiento${
    movementCount === 1 ? '' : 's'
  }${
    isDisplayedUnconfirmed
      ? movementCount === 1
        ? ' disponible'
        : ' disponibles'
      : ''
  }`;

  const daysWithMovements = new Set(
    Object.entries(week?.byDate ?? {})
      .filter(([, entries]) => entries.length > 0)
      .map(([date]) => date),
  );

  const canRetryProvisional =
    week !== null && !confirmedWeek && !isPending && !hasError;

  const selectDate = (date: string) => {
    if (selected === date) return;

    setSelection({
      selected: date,
      previous: displayedDay,
    });

    if (getAgendaMonday(date) !== monday) {
      setCache((previous) => ({
        ...getWeekCache(initialWeeks, maintenanceStatus, previous),
        provisionalWeek: null,
        failedWeek: null,
        retryWeek: null,
      }));
    }
  };

  useEffect(() => {
    if (!isPending) return;

    const controller = new AbortController();

    const loadWeek = async () => {
      try {
        const response = await fetch(`/api/agenda?week=${monday}`, {
          signal: controller.signal,
          cache: 'no-store',
        });

        if (controller.signal.aborted) return;

        const redirectedToLogin =
          response.redirected && new URL(response.url).pathname === '/login';

        if (response.status === 401 || redirectedToLogin) {
          const body: unknown = redirectedToLogin
            ? null
            : await response.json().catch(() => null);

          if (controller.signal.aborted) return;

          const sessionInvalid =
            redirectedToLogin ||
            (body !== null &&
              typeof body === 'object' &&
              'code' in body &&
              body.code === 'SESSION_INVALID');

          setCache(getWeekCache(initialWeeks, maintenanceStatus));
          setSelection((current) => ({ ...current, previous: null }));
          setAuthorization(sessionInvalid ? 'session-invalid' : 'rejected');

          if (sessionInvalid) {
            invalidateSession();
          }

          return;
        }

        if (!response.ok) {
          throw new Error('No se pudo cargar la semana.');
        }

        const data = agendaWeekResponseSchema.parse(await response.json());

        if (data.week.monday !== monday) {
          throw new Error('La semana recibida no coincide.');
        }

        if (controller.signal.aborted) return;

        setCache((previous) => {
          if (controller.signal.aborted) {
            return previous;
          }

          const current = getWeekCache(
            initialWeeks,
            maintenanceStatus,
            previous,
          );

          if (data.maintenanceStatus === 'unconfirmed') {
            return {
              ...current,
              provisionalWeek: data.week,
              failedWeek: null,
              retryWeek: null,
            };
          }

          const weeks = new Map(current.weeks);

          weeks.set(monday, data.week);

          if (weeks.size > MAX_CACHED_WEEKS) {
            const oldestWeek = weeks.keys().next().value;

            if (oldestWeek !== undefined) {
              weeks.delete(oldestWeek);
            }
          }

          return {
            ...current,
            weeks,
            provisionalWeek: null,
            failedWeek: null,
            retryWeek: null,
          };
        });

        if (authorization === 'retrying') {
          setAuthorization('recovered');
        }
      } catch {
        if (controller.signal.aborted) return;

        if (authorization === 'retrying') {
          setAuthorization('rejected');
          return;
        }

        setCache((previous) => {
          if (controller.signal.aborted) {
            return previous;
          }

          return {
            ...getWeekCache(initialWeeks, maintenanceStatus, previous),
            failedWeek: monday,
            retryWeek: null,
          };
        });
      }
    };

    void loadWeek();

    return () => controller.abort();
  }, [
    monday,
    isPending,
    initialWeeks,
    maintenanceStatus,
    authorization,
    invalidateSession,
  ]);

  const retry = () => {
    setCache((previous) => ({
      ...getWeekCache(initialWeeks, maintenanceStatus, previous),
      failedWeek: null,
      retryWeek: monday,
    }));
  };

  if (!isAuthorized) {
    const sessionInvalid = authorization === 'session-invalid';
    const isRetrying = authorization === 'retrying';

    return (
      <section
        aria-label="Agenda semanal"
        aria-busy={isRetrying}
        className="flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-surface p-4 @min-[1120px]:p-5"
      >
        <Typography type="h3">Agenda semanal</Typography>

        {isRetrying ? (
          <p role="status" className="typography--body-sm text-muted">
            Consultando movimientos del {formatDateLong(selected)}…
          </p>
        ) : (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl bg-danger-soft p-3 text-danger-soft-foreground"
          >
            <IconAlertCircle
              size={18}
              strokeWidth={1.75}
              className="mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <p className="typography--body-sm">
              {sessionInvalid
                ? 'Tu sesión ya no es válida. Vuelve a iniciar sesión.'
                : 'No pudimos autorizar la consulta de la semana seleccionada. Inténtalo de nuevo.'}
            </p>
          </div>
        )}

        {sessionInvalid ? (
          <a
            href="/login"
            className="typography--body-sm inline-flex min-h-11 items-center justify-center font-medium text-accent underline underline-offset-4"
          >
            Ir al inicio de sesión
          </a>
        ) : (
          <Button
            variant="outline"
            isDisabled={isRetrying}
            onPress={() => setAuthorization('retrying')}
            className="min-h-11"
          >
            {isRetrying ? 'Consultando…' : 'Reintentar'}
          </Button>
        )}
      </section>
    );
  }

  return (
    <section
      aria-label="Agenda semanal"
      className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-surface p-4 @min-[1120px]:p-5"
    >
      <WeeklyCalendar
        today={today}
        selected={selected}
        daysWithMovements={daysWithMovements}
        maintenanceStatus={resolvedDay?.maintenanceStatus ?? null}
        isPending={isPending}
        onSelectDate={selectDate}
      />

      <section
        aria-labelledby="agenda-day"
        className="flex min-w-0 flex-col border-t border-border pt-4"
      >
        <div aria-busy={isPending} className="flex flex-col">
          <div aria-live="polite" className="mb-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Typography type="h3" id="agenda-day">
                {displayedDate === today ? 'Hoy · ' : ''}
                {displayedDateLabel}
              </Typography>

              {movementCount > 0 && (
                <span className="typography--body-xs rounded-full bg-default px-2.5 py-1 font-medium text-default-foreground tabular-nums">
                  {movementLabel}
                </span>
              )}
            </div>

            {isDisplayedUnconfirmed && movementCount > 0 && (
              <p className="typography--body-xs font-medium text-warning-soft-foreground">
                Podrían faltar algunos ingresos previstos.
              </p>
            )}
          </div>

          {displayedDay &&
            (movementCount > 0 ? (
              <MovementList entries={previewEntries} />
            ) : (
              <DashboardEmptyState
                variant="agenda"
                title={
                  isDisplayedUnconfirmed
                    ? 'Sin movimientos para mostrar'
                    : 'Un día sin compromisos'
                }
                description={
                  isDisplayedUnconfirmed
                    ? 'Podrían faltar ingresos previstos para este día.'
                    : 'No tienes movimientos pendientes para este día.'
                }
              />
            ))}

          {hasMoreMovements && (
            <div className="mt-3 border-t border-border pt-2">
              <Modal>
                <Button
                  variant="ghost"
                  isDisabled={isPending}
                  className="group min-h-11 w-full justify-between rounded-xl px-2 text-sm font-medium text-accent tabular-nums data-[hovered=true]:bg-default"
                >
                  {isDisplayedUnconfirmed
                    ? 'Ver movimientos disponibles'
                    : `Ver los ${movementCount} movimientos`}

                  <IconArrowRight
                    size={18}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className="motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
                  />
                </Button>

                <Modal.Backdrop>
                  <Modal.Container
                    placement="auto"
                    scroll="inside"
                    size="lg"
                    className="max-sm:p-0"
                  >
                    <Modal.Dialog className="max-h-[85dvh] gap-4 overflow-hidden max-sm:mt-auto max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-t-3xl max-sm:rounded-b-none max-sm:px-4 max-sm:pt-5 max-sm:pb-4">
                      <Modal.CloseTrigger
                        aria-label="Cerrar"
                        className="size-11"
                      />

                      <Modal.Header className="shrink-0 pr-12">
                        <Modal.Heading className="typography--h2">
                          Movimientos del día
                        </Modal.Heading>

                        <p className="typography--body-sm text-muted tabular-nums">
                          {displayedDateLabel} · {movementLabel}
                        </p>

                        {isDisplayedUnconfirmed && (
                          <p className="typography--body-xs font-medium text-warning-soft-foreground">
                            Podrían faltar algunos ingresos previstos.
                          </p>
                        )}
                      </Modal.Header>

                      <Modal.Body className="min-h-0 overflow-y-auto overscroll-contain p-0">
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

        {canRetryProvisional && (
          <Button variant="outline" onPress={retry} className="mt-3 min-h-11">
            Reintentar actualización
          </Button>
        )}

        {hasError && (
          <div className="mt-3 space-y-3">
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl bg-danger-soft p-3 text-danger-soft-foreground"
            >
              <IconAlertCircle
                size={18}
                strokeWidth={1.75}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />

              <p className="typography--body-sm">
                No pudimos consultar los movimientos de la semana seleccionada.
              </p>
            </div>

            <Button variant="outline" onPress={retry} className="min-h-11">
              Reintentar
            </Button>
          </div>
        )}
      </section>
    </section>
  );
};
