'use client';

import { Button, Calendar } from '@heroui/react';
import { parseDate } from '@internationalized/date';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { useEffect, useId, useState } from 'react';
import { I18nProvider } from 'react-aria-components';

import { cn } from '@/lib/cn';
import { formatDateLong } from '@/lib/dates';
import { getAgendaMonday } from '@/modules/finance/agenda-contracts';

interface WeeklyCalendarProps {
  today: string;
  selected: string;
  daysWithMovements: ReadonlySet<string>;
  isPending: boolean;
  onSelectDate: (date: string) => void;
}

export const WeeklyCalendar = ({
  today,
  selected,
  daysWithMovements,
  isPending,
  onSelectDate,
}: WeeklyCalendarProps) => {
  const descriptionId = useId();
  const [focusedDate, setFocusedDate] = useState(selected);

  useEffect(() => {
    setFocusedDate(selected);
  }, [selected]);

  return (
    <section className="flex min-w-0 flex-1 flex-col px-1 py-2 @min-[360px]:px-3 @min-[400px]:py-4">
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
          <Calendar.Header className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2">
            <h2 className="typography typography--h2">Agenda semanal</h2>

            <div className="flex items-center">
              <Button
                slot={null}
                variant="ghost"
                className="text-accent h-11 min-w-11 rounded-lg bg-transparent px-2 text-sm font-medium underline-offset-4 data-[hovered=true]:bg-transparent data-[hovered=true]:underline data-[pressed=true]:bg-transparent"
                onPress={() => {
                  setFocusedDate(today);
                  onSelectDate(today);
                }}
              >
                Hoy
              </Button>

              <Calendar.NavButton
                slot="previous"
                className="size-11 rounded-full bg-clip-content p-1.5"
                aria-label="Semana anterior"
              >
                <IconChevronLeft size={16} aria-hidden="true" />
              </Calendar.NavButton>

              <Calendar.NavButton
                slot="next"
                className="size-11 rounded-full bg-clip-content p-1.5"
                aria-label="Semana siguiente"
              >
                <IconChevronRight size={16} aria-hidden="true" />
              </Calendar.NavButton>
            </div>

            <Calendar.Heading
              className="typography typography--body-sm text-muted col-span-2"
              format={{
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              }}
            />
          </Calendar.Header>

          <Calendar.Grid className="w-full table-fixed">
            <Calendar.GridHeader>
              {(day) => (
                <Calendar.HeaderCell className="text-muted text-xs font-medium">
                  {day}
                </Calendar.HeaderCell>
              )}
            </Calendar.GridHeader>

            <Calendar.GridBody>
              {(date) => {
                const dateKey = date.toString();
                const isToday = dateKey === today;
                const hasMovements = daysWithMovements.has(dateKey);

                return (
                  <Calendar.Cell
                    date={date}
                    className={cn(
                      'mx-auto h-11 min-h-11 w-full max-w-11 rounded-xl text-sm font-medium tabular-nums',
                      'text-foreground data-[today=true]:text-foreground data-[today=true]:bg-transparent',
                      'data-[hovered=true]:bg-accent/10',
                      'data-[today=true]:data-[hovered=true]:bg-accent/10',
                      'data-[selected=true]:bg-brand-dark data-[selected=true]:font-semibold data-[selected=true]:text-white',
                      'data-[selected=true]:data-[today=true]:bg-brand-dark data-[selected=true]:data-[today=true]:text-white',
                      'data-[selected=true]:data-[hovered=true]:bg-brand-dark',
                      isToday &&
                        'text-brand-dark ring-accent font-semibold ring-1 ring-inset data-[selected=true]:ring-0',
                    )}
                  >
                    {({ formattedDate, isSelected }) => (
                      <>
                        {formattedDate}

                        {hasMovements && (
                          <Calendar.CellIndicator
                            aria-hidden="true"
                            className={cn(
                              'bottom-1 size-1.5',
                              isSelected ? 'bg-white' : 'bg-accent',
                            )}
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

      <footer
        aria-hidden="true"
        className="typography typography--body-xs text-muted mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-4"
      >
        <span className="inline-flex items-center gap-1.5">
          <span className="border-accent size-3 rounded-sm border" />
          Hoy
        </span>

        <span className="inline-flex items-center gap-1.5">
          <span className="bg-brand-dark size-3 rounded-sm" />
          Seleccionado
        </span>

        <span className="inline-flex items-center gap-1.5">
          <span className="bg-accent size-1.5 rounded-full" />
          Con movimientos
        </span>
      </footer>

      <p id={descriptionId} className="sr-only">
        Hoy es {formatDateLong(today)}.{' '}
        {isPending
          ? 'Consultando movimientos.'
          : daysWithMovements.size > 0
            ? `Días con movimientos: ${[...daysWithMovements]
                .map(formatDateLong)
                .join(', ')}.`
            : ''}
      </p>
    </section>
  );
};
