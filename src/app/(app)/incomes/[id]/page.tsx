import { Chip, Typography } from '@heroui/react';
import {
  IconArrowDownLeft,
  IconArrowLeft,
  IconArrowUpRight,
  IconCalendar,
  IconCircleCheck,
  IconInfoCircle,
  IconRepeat,
} from '@tabler/icons-react';
import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { formatDateLong, todayInBogota } from '@/lib/dates';
import { formatCOPDecimal } from '@/lib/money';
import { requireUser } from '@/modules/auth/session';
import { getIncomeDetail } from '@/modules/finance/queries';
import { EndIncomeRecurrenceDialog } from '@/modules/incomes/components/end-income-recurrence-dialog';
import { IncomeHeaderActions } from '@/modules/incomes/components/income-header-actions';
import { ReceiveIncomeDialog } from '@/modules/incomes/components/receive-income-dialog';
import {
  type IncomeSearchParams,
  incomeFilters,
  incomeHref,
} from '@/modules/incomes/filters';
import {
  getIncomeFrequencyLabel,
  getIncomeStatus,
} from '@/modules/incomes/presentation';

export const metadata: Metadata = {
  title: 'Detalle del ingreso',
};

interface IncomeDetailPageProps {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<IncomeSearchParams>;
}

export default async function IncomeDetailPage({
  params,
  searchParams,
}: IncomeDetailPageProps) {
  await requireUser();

  const [{ id }, filters] = await Promise.all([params, searchParams]);

  const income = await getIncomeDetail(id);

  if (!income) notFound();

  const today = todayInBogota();
  const { state, type } = incomeFilters(filters);
  const back = incomeHref(state, type);

  const received = income.state === 'received';

  const canReceive = !received && income.scheduled_date <= today;

  const isSeriesRoot = income.is_recurring && !income.parent_recurring_id;

  const belongsToSeries = Boolean(
    income.is_recurring ||
      income.recurring_frequency ||
      income.parent_recurring_id ||
      income.recurrence_anchor ||
      income.generated_period,
  );

  const frequency = getIncomeFrequencyLabel(income.recurring_frequency);

  const status = getIncomeStatus({
    received,
    scheduledDate: income.scheduled_date,
    today,
  });

  const StatusIcon = status.icon;

  const information = [
    {
      label: 'Categoría',
      value: income.category?.name ?? 'Sin categoría',
    },
    {
      label: 'Tipo de ingreso',
      value: belongsToSeries ? 'Recurrente' : 'Único',
    },
    ...(frequency
      ? [
          {
            label: 'Frecuencia',
            value: frequency,
          },
        ]
      : []),
  ];

  return (
    <div className="@container mx-auto flex min-w-0 flex-col gap-5 pb-6">
      {/* Encabezado */}
      <header className="min-w-0 space-y-4">
        <div className="flex min-w-0 items-center justify-between gap-3">
          <Link
            href={back as Route}
            className="typography--body-sm inline-flex min-h-10 items-center gap-2 rounded-lg font-medium text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-safe:transition-colors"
          >
            <IconArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
            Mis ingresos
          </Link>

          <IncomeHeaderActions
            key={`header-${income.id}`}
            back={back}
            income={{
              id: income.id,
              title: income.title,
              received,
              isSeriesRoot,
            }}
          />
        </div>

        <div className="flex min-w-0 items-start gap-3">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-muted">
            <IconArrowDownLeft
              size={26}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <Typography type="h1" className="wrap-break-word">
              {income.title}
            </Typography>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-muted">
                {belongsToSeries && (
                  <IconRepeat
                    size={16}
                    strokeWidth={1.75}
                    className="shrink-0"
                    aria-hidden="true"
                  />
                )}

                <span className="typography--body-sm">
                  {belongsToSeries ? 'Ingreso recurrente' : 'Ingreso único'}
                </span>
              </div>

              <Chip
                color={status.color}
                variant="soft"
                size="sm"
                className={status.className}
              >
                <StatusIcon size={14} strokeWidth={1.75} aria-hidden="true" />

                {status.label}
              </Chip>
            </div>
          </div>
        </div>
      </header>

      {/* Resumen financiero y recepción */}
      <div className="grid min-w-0 items-stretch gap-3 @min-[760px]:grid-cols-2">
        <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
          <div className="space-y-1">
            <Typography type="body-sm" color="muted">
              Importe del ingreso
            </Typography>

            <p className="typography--h1 font-semibold wrap-anywhere tabular-nums">
              {formatCOPDecimal(income.amount)}
            </p>
          </div>

          <Typography type="body-sm" color="muted">
            {received
              ? 'Este ingreso ya fue registrado como recibido.'
              : 'Este es el importe que esperas recibir.'}
          </Typography>
        </section>

        <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
          <Typography type="h4" weight="semibold">
            Recepción del ingreso
          </Typography>

          <div className="flex items-start gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface-secondary text-muted">
              <IconCalendar size={20} strokeWidth={1.75} aria-hidden="true" />
            </div>

            <div className="min-w-0 space-y-1">
              <Typography type="body-xs" color="muted">
                Fecha prevista
              </Typography>

              <Typography type="body" weight="medium" className="tabular-nums">
                <time dateTime={income.scheduled_date}>
                  {formatDateLong(income.scheduled_date)}
                </time>
              </Typography>
            </div>
          </div>

          {received && income.received_business_date && (
            <div className="flex items-start gap-3 border-t border-border pt-4">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <IconCircleCheck
                  size={20}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </div>

              <div className="min-w-0 space-y-1">
                <Typography type="body-xs" color="muted">
                  Fecha de recepción
                </Typography>

                <Typography
                  type="body"
                  weight="medium"
                  className="tabular-nums"
                >
                  <time dateTime={income.received_business_date}>
                    {formatDateLong(income.received_business_date)}
                  </time>
                </Typography>
              </div>
            </div>
          )}

          {!received && (
            <div className="mt-auto border-t border-border pt-4">
              {canReceive ? (
                <ReceiveIncomeDialog
                  key={`receive-${income.id}`}
                  income={{
                    id: income.id,
                    title: income.title,
                    amount: income.amount,
                  }}
                />
              ) : (
                <div className="flex items-start gap-2.5 text-muted">
                  <IconInfoCircle
                    size={18}
                    strokeWidth={1.75}
                    className="mt-0.5 shrink-0"
                    aria-hidden="true"
                  />

                  <Typography type="body-sm" color="muted">
                    Podrás registrar este ingreso cuando llegue su fecha
                    prevista de recepción.
                  </Typography>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Información general */}
      <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
        <Typography type="h4" weight="semibold">
          Información del ingreso
        </Typography>

        <dl className="divide-y divide-border">
          {information.map((item) => (
            <div
              key={item.label}
              className="flex flex-wrap items-start justify-between gap-2 py-3 first:pt-0 last:pb-0"
            >
              <dt className="typography--body-sm text-muted">{item.label}</dt>

              <dd className="typography--body-sm min-w-0 text-right font-medium wrap-break-word text-foreground">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>

        {income.description && (
          <div className="space-y-2 border-t border-border pt-4">
            <Typography type="body-sm" weight="medium">
              Descripción
            </Typography>

            <Typography
              type="body-sm"
              color="muted"
              className="wrap-break-word whitespace-pre-wrap"
            >
              {income.description}
            </Typography>
          </div>
        )}
      </section>

      {/* Gestión de la recurrencia */}
      {isSeriesRoot && (
        <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-secondary text-muted">
              <IconRepeat size={22} strokeWidth={1.75} aria-hidden="true" />
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Typography type="h4" weight="semibold">
                  Recurrencia
                </Typography>

                <Chip
                  color="success"
                  variant="soft"
                  size="sm"
                  className="bg-accent-soft text-accent"
                >
                  Activa
                </Chip>
              </div>

              <Typography type="body-sm" color="muted">
                Este ingreso tiene una recurrencia activa. Puedes finalizarla
                cuando dejes de esperar nuevos ingresos de esta serie.
              </Typography>
            </div>
          </div>

          <div className="border-t border-border pt-4">
            <EndIncomeRecurrenceDialog
              key={`recurrence-${income.id}`}
              income={{
                id: income.id,
                title: income.title,
              }}
            />
          </div>
        </section>
      )}

      {/* Ingreso generado por una recurrencia */}
      {income.parent_recurring_id && (
        <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-secondary text-muted">
              <IconRepeat size={22} strokeWidth={1.75} aria-hidden="true" />
            </div>

            <div className="min-w-0 space-y-1">
              <Typography type="h4" weight="semibold">
                Serie recurrente
              </Typography>

              <Typography type="body-sm" color="muted">
                Este movimiento forma parte de una serie de ingresos. Puedes
                consultar su ingreso de origen para gestionar la recurrencia.
              </Typography>
            </div>
          </div>

          <Link
            href={incomeHref(state, type, income.parent_recurring_id) as Route}
            className="button button--outline button--md w-full sm:w-auto"
          >
            Ver ingreso de origen
            <IconArrowUpRight size={18} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </section>
      )}
    </div>
  );
}
