'use client';

import { Button, Calendar } from '@heroui/react';
import { parseDate } from '@internationalized/date';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { useContext, useEffect, useId, useState } from 'react';
import { CalendarStateContext, I18nProvider } from 'react-aria-components';

import { cn } from '@/lib/cn';
import { formatDateLong } from '@/lib/dates';
import { getAgendaMonday } from '@/modules/finance/agenda-contracts';
import type { MaintenanceStatus } from '@/modules/finance/maintenance-contracts';

import { formatWeeklyCalendarHeading } from './weekly-calendar-heading';

const weekdayFormatter = new Intl.DateTimeFormat('es-CO', {
  weekday: 'short',
  timeZone: 'UTC',
});

const WeeklyCalendarHeading = () => {
  const state = useContext(CalendarStateContext);
  if (!state) throw new Error('El encabezado requiere un calendario.');

  return (
    <h2
      data-slot="calendar-heading"
      className="typography--body-sm col-span-2 text-muted"
    >
      {formatWeeklyCalendarHeading(
        state.visibleRange.start.toString(),
        state.visibleRange.end.toString(),
      )}
    </h2>
  );
};

interface WeeklyCalendarProps {
  today: string;
  selected: string;
  daysWithMovements: ReadonlySet<string>;
  maintenanceStatus: MaintenanceStatus | null;
  isPending: boolean;
  onSelectDate: (date: string) => void;
}

export const WeeklyCalendar = ({
  today,
  selected,
  daysWithMovements,
  maintenanceStatus,
  isPending,
  onSelectDate,
}: WeeklyCalendarProps) => {
  const descriptionId = useId();
  const [focusedDate, setFocusedDate] = useState(selected);

  useEffect(() => {
    setFocusedDate(selected);
  }, [selected]);

  return (
    <section className="min-w-0">
      <I18nProvider locale="es-u-fw-mon">
        <Calendar
          aria-label="Agenda financiera semanal"
          aria-describedby={descriptionId}
          aria-busy={isPending}
          className="w-full max-w-none"
          visibleDuration={{ weeks: 1 }}
          minValue={parseDate('1001-01-01')}
          maxValue={parseDate('9998-12-31')}
          value={parseDate(selected)}
          focusedValue={parseDate(focusedDate)}
          onChange={(date) => {
            if (date) onSelectDate(date.toString());
          }}
          onFocusChange={(date) => {
            const nextDate = date.toString();

            setFocusedDate(nextDate);

            if (getAgendaMonday(nextDate) !== getAgendaMonday(selected)) {
              onSelectDate(nextDate);
            }
          }}
        >
          <Calendar.Header className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 p-0">
            <h2 className="typography--h2 font-semibold">Agenda semanal</h2>

            <div className="flex items-center gap-1">
              <Button
                slot={null}
                variant="ghost"
                className="h-11 min-w-11 rounded-full px-3 text-accent data-[hovered=true]:bg-default"
                onPress={() => {
                  setFocusedDate(today);
                  onSelectDate(today);
                }}
              >
                Hoy
              </Button>

              <Calendar.NavButton
                slot="previous"
                className="size-11 rounded-full border border-border bg-surface p-0 text-foreground data-[hovered=true]:bg-default"
                aria-label="Semana anterior"
              >
                <IconChevronLeft
                  size={19}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </Calendar.NavButton>

              <Calendar.NavButton
                slot="next"
                className="size-11 rounded-full border border-border bg-surface p-0 text-foreground data-[hovered=true]:bg-default"
                aria-label="Semana siguiente"
              >
                <IconChevronRight
                  size={19}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </Calendar.NavButton>
            </div>

            <WeeklyCalendarHeading />
          </Calendar.Header>

          <Calendar.Grid className="w-full gap-x-1.5 @min-[420px]:gap-x-2 [&>tbody>tr:first-child>td]:mt-0">
            <Calendar.GridHeader>
              {(day) => (
                <Calendar.HeaderCell className="sr-only">
                  {day}
                </Calendar.HeaderCell>
              )}
            </Calendar.GridHeader>

            <Calendar.GridBody>
              {(date) => {
                const dateKey = date.toString();
                const isToday = dateKey === today;
                const hasMovements = daysWithMovements.has(dateKey);

                const weekday = weekdayFormatter
                  .format(date.toDate('UTC'))
                  .replace(/\.$/, '');

                return (
                  <Calendar.Cell
                    date={date}
                    className={cn(
                      'relative flex aspect-auto h-19 min-h-19 w-full max-w-none min-w-0 flex-col items-center justify-center gap-1 rounded-xl bg-background pb-2 text-foreground',
                      'motion-safe:transition-colors motion-safe:duration-150',
                      'data-[hovered=true]:bg-default',
                      'data-[today=true]:bg-background data-[today=true]:text-foreground',
                      'data-[today=true]:data-[hovered=true]:bg-default',
                      'data-[selected=true]:bg-accent-soft data-[selected=true]:text-accent-soft-foreground',
                      'data-[selected=true]:bg-accent/25 data-[selected=true]:text-accent',
                      'data-[selected=true]:data-[hovered=true]:bg-accent/25',
                      'data-[selected=true]:data-[pressed=true]:bg-accent/25',
                      'data-[selected=true]:data-[today=true]:bg-accent/25 data-[selected=true]:data-[today=true]:text-accent',
                      isToday &&
                        'ring-1 ring-accent ring-inset data-[selected=true]:ring-0',
                    )}
                  >
                    {({ formattedDate, isSelected }) => (
                      <>
                        <span
                          aria-hidden="true"
                          className={cn(
                            'typography--body-xs font-medium capitalize',
                            !isSelected && 'text-muted',
                          )}
                        >
                          {weekday}
                        </span>

                        <span className="typography--h2 font-semibold tabular-nums">
                          {formattedDate}
                        </span>

                        {hasMovements && (
                          <Calendar.CellIndicator
                            aria-hidden="true"
                            className="bottom-2.5 size-1 rounded-full bg-accent"
                          />
                        )}
                      </>
                    )}
                  </Calendar.Cell>
                );
              }}
            </Calendar.GridBody>
          </Calendar.Grid>
        </Calendar>
      </I18nProvider>

      <p id={descriptionId} className="sr-only">
        Hoy es {formatDateLong(today)}.{' '}
        {isPending ? (
          'Consultando movimientos.'
        ) : maintenanceStatus === null ? (
          'No se pudieron consultar los movimientos de esta semana.'
        ) : (
          <>
            {daysWithMovements.size > 0 &&
              `Días con movimientos disponibles: ${[...daysWithMovements]
                .map(formatDateLong)
                .join(', ')}. `}

            {maintenanceStatus === 'unconfirmed' &&
              'La actualización no está confirmada. Podrían faltar ingresos previstos.'}
          </>
        )}
      </p>
    </section>
  );
};
