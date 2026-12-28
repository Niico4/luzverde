import { Chip } from '@heroui/react';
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
  incomePage,
} from '@/modules/incomes/filters';
import {
  getIncomeFrequencyLabel,
  getIncomeStatus,
} from '@/modules/incomes/presentation';

export const metadata: Metadata = {
  title: 'Detalle del ingreso',
};

interface IncomeDetailPageProps {
  params: Promise<{ id: string }>;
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
  const page = incomePage(filters.page);
  const back = incomeHref(state, type, undefined, page) as Route;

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
    { label: 'Categoría', value: income.category?.name ?? 'Sin categoría' },
    {
      label: 'Tipo de ingreso',
      value: belongsToSeries ? 'Recurrente' : 'Único',
    },
    ...(frequency ? [{ label: 'Frecuencia', value: frequency }] : []),
  ];

  return (
    <main className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-6 pb-8">
      <header className="min-w-0 space-y-5">
        <div className="flex min-w-0 items-center justify-between gap-3">
          <Link
            href={back}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg text-muted transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <IconArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
            <span className="typography--body-sm font-medium">
              Mis ingresos
            </span>
          </Link>

          <IncomeHeaderActions
            key={`header-${income.id}`}
            back={back}
            income={{
              id: income.id,
              title: income.title,
              received,
              editRevision: income.edit_revision,
              isSeriesRoot,
            }}
          />
        </div>

        <div className="flex min-w-0 items-start gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface-secondary text-muted sm:size-12">
            <IconArrowDownLeft
              size={24}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            <h1 className="typography--h1 wrap-break-word">{income.title}</h1>

            <div className="flex flex-wrap items-center gap-2">
              <Chip
                color={status.color}
                variant="soft"
                size="sm"
                className={status.className}
              >
                <StatusIcon size={14} strokeWidth={1.75} aria-hidden="true" />
                {status.label}
              </Chip>

              <span className="inline-flex items-center gap-1.5 text-muted">
                {belongsToSeries && (
                  <IconRepeat size={15} strokeWidth={1.75} aria-hidden="true" />
                )}
                <span className="typography--body-xs">
                  {belongsToSeries ? 'Recurrente' : 'Ingreso único'}
                </span>
              </span>
            </div>
          </div>
        </div>
      </header>

      <section className="min-w-0 space-y-5 rounded-2xl border border-border bg-surface p-4 sm:p-5">
        <div className="min-w-0 space-y-1.5">
          <p className="typography--body-sm text-muted">
            {received ? 'Importe recibido' : 'Importe previsto'}
          </p>
          <p className="typography--h1 font-semibold wrap-anywhere text-foreground tabular-nums">
            {formatCOPDecimal(income.amount)}
          </p>
          <p className="typography--body-xs text-muted">
            {received
              ? 'Este ingreso ya forma parte de tus ingresos reales.'
              : 'Este importe aún no se ha registrado como recibido.'}
          </p>
        </div>

        <div className="grid gap-4 rounded-xl bg-surface-secondary p-3.5 sm:grid-cols-2">
          <div className="flex min-w-0 items-start gap-2.5">
            <IconCalendar
              size={19}
              strokeWidth={1.75}
              className="mt-0.5 shrink-0 text-muted"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-1">
              <p className="typography--body-xs text-muted">Fecha prevista</p>
              <p className="typography--body-sm font-medium tabular-nums">
                <time dateTime={income.scheduled_date}>
                  {formatDateLong(income.scheduled_date)}
                </time>
              </p>
            </div>
          </div>

          {received && income.received_business_date && (
            <div className="flex min-w-0 items-start gap-2.5">
              <IconCircleCheck
                size={19}
                strokeWidth={1.75}
                className="mt-0.5 shrink-0 text-success"
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-1">
                <p className="typography--body-xs text-muted">
                  Fecha de recepción
                </p>
                <p className="typography--body-sm font-medium tabular-nums">
                  <time dateTime={income.received_business_date}>
                    {formatDateLong(income.received_business_date)}
                  </time>
                </p>
              </div>
            </div>
          )}
        </div>

        {!received &&
          (canReceive ? (
            <ReceiveIncomeDialog
              key={`receive-${income.id}`}
              income={{
                id: income.id,
                title: income.title,
                amount: income.amount,
              }}
            />
          ) : (
            <div className="flex items-start gap-2.5">
              <IconInfoCircle
                size={18}
                strokeWidth={1.75}
                className="mt-0.5 shrink-0 text-muted"
                aria-hidden="true"
              />
              <p className="typography--body-sm text-muted">
                Podrás registrar la recepción cuando llegue la fecha prevista.
              </p>
            </div>
          ))}
      </section>

      <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
        <h2 className="typography--h4 font-semibold">
          Información del ingreso
        </h2>

        <dl className="grid min-w-0 gap-x-6 gap-y-4 sm:grid-cols-2">
          {information.map((item) => (
            <div key={item.label} className="min-w-0 space-y-1">
              <dt className="typography--body-xs text-muted">{item.label}</dt>
              <dd className="typography--body-sm font-medium wrap-break-word text-foreground">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>

        {income.description && (
          <div className="space-y-1.5 border-t border-border pt-4">
            <h3 className="typography--body-sm font-medium">
              Notas adicionales
            </h3>
            <p className="typography--body-sm wrap-break-word whitespace-pre-wrap text-muted">
              {income.description}
            </p>
          </div>
        )}
      </section>

      {isSeriesRoot && (
        <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-secondary text-muted">
              <IconRepeat size={21} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="typography--h4 font-semibold">Recurrencia</h2>
                <Chip color="success" variant="soft" size="sm">
                  Activa
                </Chip>
              </div>
              <p className="typography--body-sm text-muted">
                Seguirás teniendo ingresos previstos de esta serie hasta que
                finalices su recurrencia.
              </p>
            </div>
          </div>

          <EndIncomeRecurrenceDialog
            key={`recurrence-${income.id}`}
            back={back}
            income={{ id: income.id, title: income.title }}
          />
        </section>
      )}

      {income.parent_recurring_id && (
        <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-secondary text-muted">
              <IconRepeat size={21} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <h2 className="typography--h4 font-semibold">
                Ingreso de una serie
              </h2>
              <p className="typography--body-sm text-muted">
                Este ingreso se generó a partir de una recurrencia. Puedes
                consultar el ingreso de origen para gestionar la serie.
              </p>
            </div>
          </div>

          <Link
            href={
              incomeHref(state, type, income.parent_recurring_id, page) as Route
            }
            prefetch={false}
            className="button button--outline button--md inline-flex w-full items-center justify-center gap-2 sm:w-auto"
          >
            Ver ingreso de origen
            <IconArrowUpRight size={18} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </section>
      )}
    </main>
  );
}
