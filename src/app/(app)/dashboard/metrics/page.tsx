import { Typography } from '@heroui/react';
import {
  IconArrowDownLeft,
  IconArrowLeft,
  IconArrowUpRight,
  IconCashBanknoteMinus,
  IconCashBanknotePlus,
  IconClock,
} from '@tabler/icons-react';
import Link from 'next/link';

import { DistributionBars } from '@/components/finance/obligation-card';
import { cn } from '@/lib/cn';
import { formatDateLong } from '@/lib/dates';
import { formatCOP, money } from '@/lib/money';
import { getFinanceSnapshot } from '@/modules/finance/queries';

import { DashboardEmptyState } from '../_components/dashboard-empty-state';

export const metadata = {
  title: 'Panorama financiero',
};

const sectionClassName =
  'min-w-0 rounded-2xl border border-border p-4 @min-[640px]:p-5';

interface MetricBreakdownProps {
  id: string;
  title: string;
  end: string;
  incomingLabel: string;
  incoming: string;
  outgoingLabel: string;
  outgoing: string;
  balanceLabel: string;
  balance: string;
}

const MetricBreakdown = ({
  id,
  title,
  end,
  incomingLabel,
  incoming,
  outgoingLabel,
  outgoing,
  balanceLabel,
  balance,
}: MetricBreakdownProps) => {
  const rows = [
    {
      label: incomingLabel,
      amount: incoming,
      Icon: IconArrowDownLeft,
      tone: 'text-inflow',
    },
    {
      label: outgoingLabel,
      amount: outgoing,
      Icon: IconArrowUpRight,
      tone: 'text-outflow',
    },
  ];

  return (
    <section aria-labelledby={id} className={sectionClassName}>
      <header className="space-y-1">
        <Typography type="h2" id={id}>
          {title}
        </Typography>

        <p className="typography typography--body-xs text-muted">
          Hasta el <time dateTime={end}>{formatDateLong(end)}</time>
        </p>
      </header>

      <dl className="mt-4 space-y-3">
        {rows.map(({ label, amount, Icon, tone }) => (
          <div
            key={label}
            className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"
          >
            <dt className="typography typography--body-sm flex items-center gap-2">
              <Icon
                size={17}
                strokeWidth={1.75}
                className={tone}
                aria-hidden="true"
              />

              {label}
            </dt>

            <dd
              className={cn(
                'typography typography--body-sm font-semibold wrap-anywhere tabular-nums',
                tone,
              )}
            >
              {formatCOP(amount)}
            </dd>
          </div>
        ))}

        <div className="border-border space-y-1 border-t pt-3">
          <dt className="typography typography--body-sm text-muted">
            {balanceLabel}
          </dt>

          <dd className="typography typography--h1 wrap-anywhere tabular-nums">
            {formatCOP(balance)}
          </dd>
        </div>
      </dl>
    </section>
  );
};

export default async function MetricsPage() {
  const { metrics, today, monthEnd } = await getFinanceSnapshot();

  const hasOverdue = money(metrics.overdueAmount).gt(0);

  const obligations = [
    {
      label: 'Por pagar',
      amount: metrics.payablePending,
      Icon: IconCashBanknoteMinus,
      tone: 'text-outflow',
      surface: 'bg-outflow/10',
    },
    {
      label: 'Por cobrar',
      amount: metrics.receivablePending,
      Icon: IconCashBanknotePlus,
      tone: 'text-inflow',
      surface: 'bg-inflow/10',
    },
    {
      label: 'Importe vencido',
      amount: metrics.overdueAmount,
      Icon: IconClock,
      tone: hasOverdue ? 'text-amber-800' : 'text-muted',
      surface: hasOverdue ? 'bg-amber-50' : 'bg-neutral-50',
    },
  ];

  return (
    <div className="@container space-y-5 pb-6">
      <header className="space-y-3">
        <Link
          href="/dashboard"
          className="typography typography--body-sm text-accent group inline-flex min-h-11 items-center gap-2 font-medium"
        >
          <IconArrowLeft
            size={18}
            aria-hidden="true"
            className="transition-transform motion-safe:group-hover:-translate-x-0.5"
          />
          Volver al inicio
        </Link>

        <div className="space-y-1">
          <Typography type="h1">
            Panorama financiero
            <span className="text-accent" aria-hidden="true">
              .
            </span>
          </Typography>

          <Typography type="body-sm" color="muted">
            Consulta tus movimientos y compromisos pendientes.
          </Typography>
        </div>
      </header>

      <div className="grid gap-4 @min-[640px]:grid-cols-2">
        <MetricBreakdown
          id="registered-movements"
          title="Movimientos registrados"
          end={today}
          incomingLabel="Entradas recibidas"
          incoming={metrics.realInflow}
          outgoingLabel="Pagos registrados"
          outgoing={metrics.realOutflow}
          balanceLabel="Saldo registrado"
          balance={metrics.availableToday}
        />

        <MetricBreakdown
          id="monthly-pending-movements"
          title="Pendientes del mes"
          end={monthEnd}
          incomingLabel="Entradas esperadas"
          incoming={metrics.monthInflow}
          outgoingLabel="Pagos pendientes"
          outgoing={metrics.monthOutflow}
          balanceLabel="Balance de pendientes"
          balance={metrics.projectedMonth}
        />
      </div>

      <section
        aria-labelledby="pending-obligations"
        className={sectionClassName}
      >
        <header className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <Typography type="h2" id="pending-obligations">
            Tus obligaciones
          </Typography>

          <Typography type="body-xs" color="muted">
            Vencidas y futuras
          </Typography>
        </header>

        <dl className="grid gap-3 @min-[540px]:grid-cols-3">
          {obligations.map(({ label, amount, Icon, tone, surface }) => (
            <div
              key={label}
              className={cn('min-w-0 space-y-3 rounded-xl p-4', surface)}
            >
              <dt className="typography typography--body-sm flex items-center gap-2.5 font-medium">
                <span
                  className={cn(
                    'flex size-9 shrink-0 items-center justify-center rounded-lg',
                    surface,
                    tone,
                  )}
                >
                  <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
                </span>

                {label}
              </dt>

              <dd
                className={cn(
                  'typography typography--h1 wrap-anywhere tabular-nums',
                  tone,
                )}
              >
                {formatCOP(amount)}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section
        aria-labelledby="obligations-distribution"
        className={sectionClassName}
      >
        <header className="mb-4 space-y-1">
          <Typography type="h2" id="obligations-distribution">
            Obligaciones por categoría
          </Typography>

          <Typography type="body-xs" color="muted">
            Distribución de tus compromisos
          </Typography>
        </header>

        {metrics.distribution.length > 0 ? (
          <DistributionBars items={metrics.distribution} />
        ) : (
          <DashboardEmptyState
            className="min-h-40"
            title="Sin datos de distribución"
            description="Todavía no hay importes para mostrar por categoría."
          />
        )}
      </section>
    </div>
  );
}
