'use client';

import { Typography } from '@heroui/react';
import { IconAlertTriangle, IconInfoCircle } from '@tabler/icons-react';
import { useState } from 'react';

import { cn } from '@/lib/cn';
import { formatDateCompact, parseISODate } from '@/lib/dates';
import { formatCOP, money } from '@/lib/money';
import type { MaintenanceStatus } from '@/modules/finance/maintenance-contracts';
import type { FinancialProjectionData } from '@/modules/finance/pending-movements';

import { DashboardEmptyState } from '../dashboard-empty-state';

type Week = FinancialProjectionData['weeks'][number];

interface FinancialProjectionChartProps {
  weeks: FinancialProjectionData['weeks'];
  maintenanceStatus: MaintenanceStatus;
}

interface ProjectionObservation {
  title: string;
  description: string;
  needsAttention: boolean;
}

const fields = [
  {
    key: 'payable',
    label: 'Pagos',
    detailLabel: 'Pagos previstos',
    bar: 'bg-muted',
  },
  {
    key: 'receivable',
    label: 'Entradas',
    detailLabel: 'Entradas previstas',
    bar: 'bg-accent',
  },
] as const;

const axisFormatter = new Intl.NumberFormat('es-CO', {
  notation: 'compact',
  maximumFractionDigits: 3,
});

const axisTicks = [1, 0.75, 0.5, 0.25, 0] as const;

const weekRange = ({ start, end }: Week) =>
  start.slice(0, 7) === end.slice(0, 7)
    ? `${parseISODate(start).getUTCDate()}–${formatDateCompact(end)}`
    : `${formatDateCompact(start)} – ${formatDateCompact(end)}`;

const getObservation = (weeks: readonly Week[]): ProjectionObservation => {
  const comparisons = weeks.map((week) => ({
    week,
    difference: money(week.payable).minus(week.receivable),
  }));

  const weeksWithMorePayments = comparisons.filter(({ difference }) =>
    difference.gt(0),
  );

  if (weeksWithMorePayments.length > 0) {
    const peak = weeksWithMorePayments.reduce((highest, current) =>
      current.difference.gt(highest.difference) ? current : highest,
    );

    const tied = weeksWithMorePayments.filter(({ difference }) =>
      difference.eq(peak.difference),
    );

    const count = weeksWithMorePayments.length;

    return {
      title:
        count === 1
          ? 'Una semana con más pagos que entradas'
          : `${count} semanas con más pagos que entradas`,
      description:
        tied.length > 1
          ? `La mayor diferencia entre pagos y entradas previstas es de ${formatCOP(
              peak.difference.toFixed(2),
            )}. Coincide en ${tied
              .map(({ week }) => weekRange(week))
              .join('; ')}.`
          : `${weekRange(peak.week)}: tienes ${formatCOP(
              peak.week.payable,
            )} por pagar ${
              money(peak.week.receivable).isZero()
                ? 'y ninguna entrada prevista.'
                : `y ${formatCOP(peak.week.receivable)} por recibir.`
            }`,
      needsAttention: true,
    };
  }

  const weeksWithPayments = weeks.filter((week) => money(week.payable).gt(0));

  if (!weeksWithPayments.length) {
    return {
      title: 'Solo entradas previstas',
      description: 'No tienes pagos previstos durante estas cuatro semanas.',
      needsAttention: false,
    };
  }

  const peak = weeksWithPayments.reduce((highest, week) =>
    money(week.payable).gt(highest.payable) ? week : highest,
  );

  const tied = weeksWithPayments.filter((week) =>
    money(week.payable).eq(peak.payable),
  );

  return {
    title: 'Mayor importe semanal por pagar',
    description:
      tied.length > 1
        ? `${formatCOP(peak.payable)} en ${tied.length} semanas: ${tied
            .map(weekRange)
            .join('; ')}.`
        : `${weekRange(peak)}: ${formatCOP(
            peak.payable,
          )} por pagar y ${formatCOP(peak.receivable)} por recibir.`,
    needsAttention: false,
  };
};

export const FinancialProjectionChart = ({
  weeks,
  maintenanceStatus,
}: FinancialProjectionChartProps) => {
  const [selectedStart, setSelectedStart] = useState<string | null>(null);

  const showReceivable = maintenanceStatus === 'succeeded';

  const visibleFields = fields.filter(
    ({ key }) => key === 'payable' || showReceivable,
  );

  const maximum = weeks.reduce(
    (max, week) =>
      visibleFields.reduce((highest, { key }) => {
        const amount = money(week[key]);

        return highest.gte(amount) ? highest : amount;
      }, max),
    money(0),
  );

  if (maximum.isZero()) {
    return (
      <DashboardEmptyState
        variant="projection"
        title={
          showReceivable ? 'Sin movimientos previstos' : 'Sin pagos previstos'
        }
        description={
          showReceivable
            ? 'No hay pagos ni entradas pendientes durante este periodo.'
            : 'No tienes pagos previstos durante este periodo. Las entradas siguen sin confirmar.'
        }
      />
    );
  }

  const selectedWeek =
    weeks.find((week) => week.start === selectedStart) ?? weeks[0];

  if (!selectedWeek) return null;

  const selectedHasMorePayments =
    showReceivable && money(selectedWeek.payable).gt(selectedWeek.receivable);

  const observation: ProjectionObservation = showReceivable
    ? getObservation(weeks)
    : {
        title: 'Entradas sin confirmar',
        description:
          'El gráfico muestra únicamente los pagos previstos hasta que podamos confirmar la actualización.',
        needsAttention: false,
      };

  const ObservationIcon = observation.needsAttention
    ? IconAlertTriangle
    : IconInfoCircle;

  return (
    <figure
      aria-label={
        showReceivable
          ? 'Pagos y entradas por semana, en pesos colombianos'
          : 'Pagos por semana, en pesos colombianos. Entradas sin confirmar.'
      }
      className="flex min-w-0 flex-col gap-4"
    >
      <div className="grid min-w-0 items-start gap-5 @min-[720px]:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {visibleFields.map(({ key, label, bar }) => (
              <span
                key={key}
                className="typography--body-xs inline-flex items-center gap-1.5 text-muted"
              >
                <span
                  aria-hidden="true"
                  className={cn('size-2.5 rounded-sm', bar)}
                />

                {label}
              </span>
            ))}
          </div>

          <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-3 pt-2">
            <div
              aria-hidden="true"
              className="relative h-40 min-w-12 @min-[720px]:h-48"
            >
              {axisTicks.map((tick) => (
                <span
                  key={tick}
                  className="typography--body-xs absolute right-0 -translate-y-1/2 whitespace-nowrap text-muted tabular-nums"
                  style={{ top: `${(1 - tick) * 100}%` }}
                >
                  {axisFormatter.format(maximum.times(tick).toNumber())}
                </span>
              ))}
            </div>

            <div className="relative min-w-0">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-40 @min-[720px]:h-48"
              >
                {axisTicks.map((tick) => (
                  <span
                    key={tick}
                    className={cn(
                      'absolute inset-x-0 border-t border-border',
                      tick !== 0 && 'border-dashed',
                    )}
                    style={{ top: `${(1 - tick) * 100}%` }}
                  />
                ))}
              </div>

              <div className="relative grid grid-cols-4 gap-2">
                {weeks.map((week) => {
                  const isSelected = week.start === selectedWeek.start;

                  return (
                    <button
                      key={week.start}
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={
                        showReceivable
                          ? `${weekRange(week)}. Pagos: ${formatCOP(
                              week.payable,
                            )}. Entradas: ${formatCOP(week.receivable)}.`
                          : `${weekRange(week)}. Pagos: ${formatCOP(
                              week.payable,
                            )}. Entradas sin confirmar.`
                      }
                      onClick={() => setSelectedStart(week.start)}
                      className="group flex min-w-0 cursor-pointer flex-col items-stretch gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                    >
                      <span
                        aria-hidden="true"
                        className="flex h-40 items-end justify-center gap-1 px-1 @min-[720px]:h-48 @min-[720px]:gap-2"
                      >
                        {visibleFields.map(({ key, bar }) => {
                          const height = money(week[key])
                            .div(maximum)
                            .times(100)
                            .toNumber();

                          return (
                            <span
                              key={key}
                              className={cn(
                                'block max-w-7 min-w-0 flex-1 rounded-t-md @min-[720px]:max-w-12',
                                bar,
                              )}
                              style={{ height: `${height}%` }}
                            />
                          );
                        })}
                      </span>

                      <span
                        className={cn(
                          'typography--body-xs flex min-h-11 items-center justify-center rounded-lg px-1 py-1.5 text-center font-medium tabular-nums',
                          'motion-safe:transition-colors motion-safe:duration-150',
                          isSelected
                            ? 'bg-accent/25 text-accent'
                            : 'text-muted group-hover:bg-default',
                        )}
                      >
                        {weekRange(week)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div
          aria-live="polite"
          className="flex min-w-0 flex-col gap-4 rounded-xl bg-background p-4 @min-[720px]:p-5"
        >
          <div className="space-y-1">
            <p className="typography--body-xs text-muted">
              Semana seleccionada
            </p>

            <Typography type="h3" weight="semibold" className="tabular-nums">
              {weekRange(selectedWeek)}
            </Typography>
          </div>

          <dl
            className={cn(
              'grid gap-4',
              showReceivable
                ? 'grid-cols-2 @min-[720px]:grid-cols-1'
                : 'grid-cols-1',
            )}
          >
            {visibleFields.map(({ key, detailLabel, bar }) => (
              <div key={key} className="min-w-0 space-y-1.5">
                <dt className="typography--body-xs flex items-center gap-1.5 text-muted">
                  <span
                    aria-hidden="true"
                    className={cn('size-2 shrink-0 rounded-sm', bar)}
                  />

                  {detailLabel}
                </dt>

                <dd className="text-lg font-semibold tracking-tight wrap-anywhere text-foreground tabular-nums @min-[720px]:text-2xl">
                  {formatCOP(selectedWeek[key])}
                </dd>
              </div>
            ))}
          </dl>

          {selectedHasMorePayments && (
            <p className="typography--body-xs flex items-start gap-1.5 font-medium text-warning-soft-foreground">
              <IconAlertTriangle
                size={15}
                strokeWidth={1.75}
                className="shrink-0"
                aria-hidden="true"
              />
              Más pagos que entradas
            </p>
          )}
        </div>
      </div>

      <figcaption
        className={cn(
          'flex items-start gap-2.5',
          observation.needsAttention
            ? 'rounded-xl bg-warning-soft p-3'
            : 'px-1 py-2',
        )}
      >
        <ObservationIcon
          size={19}
          strokeWidth={1.75}
          aria-hidden="true"
          className={cn(
            'mt-0.5 shrink-0',
            observation.needsAttention
              ? 'text-warning-soft-foreground'
              : 'text-muted',
          )}
        />

        <div className="min-w-0 space-y-1">
          <Typography
            type="body-sm"
            weight="medium"
            className={
              observation.needsAttention
                ? 'text-warning-soft-foreground'
                : 'text-foreground'
            }
          >
            {observation.title}
          </Typography>

          <p
            className={cn(
              'typography--body-xs tabular-nums',
              observation.needsAttention ? 'text-foreground' : 'text-muted',
            )}
          >
            {observation.description}
          </p>
        </div>
      </figcaption>
    </figure>
  );
};
