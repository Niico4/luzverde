import { Typography } from '@heroui/react';
import { IconClock, IconInfoCircle } from '@tabler/icons-react';

import { cn } from '@/lib/cn';
import { formatDateCompact, parseISODate } from '@/lib/dates';
import { formatCOP, money } from '@/lib/money';
import type { FinancialProjectionData } from '@/modules/finance/pending-movements';

import { DashboardEmptyState } from '../dashboard-empty-state';

type Week = FinancialProjectionData['weeks'][number];

interface ProjectionObservation {
  title: string;
  description: string;
  needsAttention: boolean;
}

const fields = [
  {
    key: 'payable',
    label: 'Pagos',
    bar: 'bg-outflow',
    text: 'text-outflow',
  },
  {
    key: 'receivable',
    label: 'Entradas',
    bar: 'bg-inflow',
    text: 'text-inflow',
  },
] as const;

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
}: Pick<FinancialProjectionData, 'weeks'>) => {
  const maximum = weeks.reduce((max, week) => {
    const payable = money(week.payable);
    const receivable = money(week.receivable);

    const higher = payable.gte(receivable) ? payable : receivable;

    return max.gte(higher) ? max : higher;
  }, money(0));

  if (maximum.isZero()) {
    return (
      <DashboardEmptyState
        className="flex-1"
        title="Sin movimientos previstos"
        description="No hay pagos ni entradas pendientes durante este periodo."
      />
    );
  }

  const observation = getObservation(weeks);

  const ObservationIcon = observation.needsAttention
    ? IconClock
    : IconInfoCircle;

  return (
    <figure
      aria-label="Pagos y entradas por semana, en pesos colombianos"
      className="@container min-w-0 space-y-4"
    >
      <ol className="divide-border grid grid-cols-[auto_minmax(1rem,1fr)_minmax(0,auto)] gap-x-2 divide-y @min-[420px]:gap-x-3">
        {weeks.map((week) => {
          const payable = money(week.payable);
          const receivable = money(week.receivable);

          const empty = payable.isZero() && receivable.isZero();

          const hasMorePayments = payable.gt(receivable);

          return (
            <li
              key={week.start}
              className="col-span-full grid grid-cols-subgrid items-center gap-y-2 py-3 first:pt-0 last:pb-0"
            >
              <div className="col-span-full flex flex-wrap items-center justify-between gap-1">
                <Typography type="h3" className="text-neutral-700">
                  {weekRange(week)}
                </Typography>

                {hasMorePayments && (
                  <span className="typography typography--body-xs font-medium text-amber-800">
                    Más pagos que entradas
                  </span>
                )}
              </div>

              {empty ? (
                <Typography
                  type="body-xs"
                  color="muted"
                  className="col-span-full"
                >
                  Sin movimientos previstos
                </Typography>
              ) : (
                <dl className="col-span-full grid grid-cols-subgrid gap-y-2">
                  {fields.map(({ key, label, bar, text }) => {
                    const width = money(week[key])
                      .div(maximum)
                      .times(100)
                      .toNumber();

                    return (
                      <div
                        key={key}
                        className="col-span-full grid grid-cols-subgrid items-center"
                      >
                        <dt className="typography typography--body-xs text-muted">
                          {label}
                        </dt>

                        <dd className="col-span-2 grid min-w-0 grid-cols-subgrid items-center">
                          <span
                            aria-hidden="true"
                            className="h-2.5 overflow-hidden rounded-full bg-neutral-100"
                          >
                            <span
                              className={cn('block h-full rounded-full', bar)}
                              style={{ width: `${width}%` }}
                            />
                          </span>

                          <span
                            className={cn(
                              'max-w-40 text-right text-sm font-semibold wrap-anywhere tabular-nums',
                              text,
                            )}
                          >
                            {formatCOP(week[key])}
                          </span>
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              )}
            </li>
          );
        })}
      </ol>

      <figcaption
        className={cn(
          'flex items-start gap-3 rounded-xl p-3',
          observation.needsAttention ? 'bg-amber-50' : 'bg-neutral-50',
        )}
      >
        <ObservationIcon
          size={19}
          strokeWidth={1.75}
          aria-hidden="true"
          className={cn(
            'mt-0.5 shrink-0',
            observation.needsAttention ? 'text-amber-800' : 'text-muted',
          )}
        />

        <div className="min-w-0 space-y-1">
          <Typography
            type="body-sm"
            weight="semibold"
            className={
              observation.needsAttention ? 'text-amber-800' : 'text-neutral-700'
            }
          >
            {observation.title}
          </Typography>

          <Typography type="body-sm" className="text-neutral-700">
            {observation.description}
          </Typography>
        </div>
      </figcaption>
    </figure>
  );
};
