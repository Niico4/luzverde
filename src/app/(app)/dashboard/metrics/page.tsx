import { Typography } from '@heroui/react';
import {
  IconAlertCircle,
  IconArrowDownLeft,
  IconArrowLeft,
  IconArrowUpRight,
} from '@tabler/icons-react';
import Link from 'next/link';

import { MaintenanceNotice } from '@/components/finance/maintenance-notice';
import { DistributionBars } from '@/components/finance/obligation-card';
import { cn } from '@/lib/cn';
import { formatDateLong } from '@/lib/dates';
import { formatCOP, money } from '@/lib/money';
import { getFinanceOverview } from '@/modules/finance/queries';

import { DashboardEmptyState } from '../_components/dashboard-empty-state';

export const metadata = {
  title: 'Panorama financiero',
};

const sectionClassName =
  'border-border bg-surface min-w-0 rounded-2xl border p-4 @min-[640px]:p-5';

interface MetricBreakdownProps {
  id: string;
  title: string;
  end: string;
  incomingLabel: string;
  incoming: string | null;
  outgoingLabel: string;
  outgoing: string;
  balanceLabel: string;
  balance: string | null;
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
    },
    {
      label: outgoingLabel,
      amount: outgoing,
      Icon: IconArrowUpRight,
    },
  ];

  return (
    <section
      aria-labelledby={id}
      className={cn(sectionClassName, '@container flex flex-col gap-4')}
    >
      <header className="space-y-1">
        <Typography type="h2" id={id} className="font-semibold">
          {title}
        </Typography>

        <p className="typography--body-xs text-muted tabular-nums">
          Hasta el <time dateTime={end}>{formatDateLong(end)}</time>
        </p>
      </header>

      <dl className="space-y-4">
        <div className="space-y-2 rounded-xl bg-background p-4">
          <dt className="typography--body-sm font-medium text-muted">
            {balanceLabel}
          </dt>

          <dd className="space-y-1">
            <span className="block text-2xl font-semibold tracking-tight wrap-anywhere text-foreground tabular-nums @min-[360px]:text-3xl">
              {balance !== null ? (
                formatCOP(balance)
              ) : (
                <span aria-hidden="true">—</span>
              )}
            </span>

            {balance === null && (
              <span className="typography--body-xs block font-medium text-warning-soft-foreground">
                Sin confirmar
              </span>
            )}
          </dd>
        </div>

        <div className="divide-y divide-border">
          {rows.map(({ label, amount, Icon }) => (
            <div
              key={label}
              className="grid min-w-0 items-center gap-x-3 gap-y-1.5 py-3 first:pt-0 last:pb-0 @min-[340px]:grid-cols-[minmax(0,1fr)_auto]"
            >
              <dt className="typography--body-sm flex items-center gap-2 text-muted">
                <Icon
                  size={19}
                  strokeWidth={1.75}
                  className="shrink-0"
                  aria-hidden="true"
                />

                {label}
              </dt>

              <dd className="min-w-0 space-y-1 @min-[340px]:max-w-40 @min-[340px]:text-right">
                <span className="typography--body-sm block font-semibold wrap-anywhere text-foreground tabular-nums">
                  {amount !== null ? (
                    formatCOP(amount)
                  ) : (
                    <span aria-hidden="true">—</span>
                  )}
                </span>

                {amount === null && (
                  <span className="typography--body-xs block font-medium text-warning-soft-foreground">
                    Sin confirmar
                  </span>
                )}
              </dd>
            </div>
          ))}
        </div>
      </dl>
    </section>
  );
};

export default async function MetricsPage() {
  const { metrics, today, monthEnd, maintenanceStatus } =
    await getFinanceOverview();

  const showExpectedIncome = maintenanceStatus === 'succeeded';
  const hasOverdue = money(metrics.overdueAmount).gt(0);

  const obligations = [
    {
      label: 'Por pagar',
      amount: metrics.payablePending,
      Icon: IconArrowUpRight,
      isOverdue: false,
    },
    {
      label: 'Por cobrar',
      amount: metrics.receivablePending,
      Icon: IconArrowDownLeft,
      isOverdue: false,
    },
    {
      label: 'Pagos vencidos',
      amount: metrics.overdueAmount,
      Icon: IconAlertCircle,
      isOverdue: hasOverdue,
    },
  ];

  return (
    <div className="@container flex min-w-0 flex-col gap-4 pb-6">
      <header className="space-y-3 pt-2">
        <Link
          href="/dashboard"
          className="group typography--body-sm inline-flex min-h-11 items-center gap-2 rounded-lg px-2 font-medium text-accent hover:bg-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-safe:transition-colors"
        >
          <IconArrowLeft
            size={18}
            strokeWidth={1.75}
            aria-hidden="true"
            className="shrink-0 motion-safe:transition-transform motion-safe:group-hover:-translate-x-0.5"
          />
          Volver al inicio
        </Link>

        <div className="space-y-1">
          <Typography
            type="h1"
            className="text-xl font-semibold tracking-tight sm:text-2xl"
          >
            Panorama financiero
            <span className="text-accent" aria-hidden="true">
              .
            </span>
          </Typography>

          <p className="typography--body-sm text-muted">
            Consulta tus movimientos y compromisos pendientes.
          </p>
        </div>
      </header>

      <MaintenanceNotice
        status={maintenanceStatus}
        description="Podrían faltar algunos ingresos previstos del mes. Tus movimientos registrados y obligaciones siguen disponibles."
      />

      <div className="grid min-w-0 items-start gap-4 @min-[640px]:grid-cols-2">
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
          incoming={showExpectedIncome ? metrics.monthInflow : null}
          outgoingLabel="Pagos pendientes"
          outgoing={metrics.monthOutflow}
          balanceLabel="Balance de pendientes"
          balance={showExpectedIncome ? metrics.projectedMonth : null}
        />
      </div>

      <section
        aria-labelledby="pending-obligations"
        className={cn(sectionClassName, 'flex flex-col gap-4')}
      >
        <header className="space-y-1">
          <Typography
            type="h2"
            id="pending-obligations"
            className="font-semibold"
          >
            Tus obligaciones
          </Typography>

          <p className="typography--body-xs text-muted">Vencidas y futuras</p>
        </header>

        <dl className="grid min-w-0 gap-3 @min-[640px]:grid-cols-3">
          {obligations.map(({ label, amount, Icon, isOverdue }) => (
            <div
              key={label}
              className={cn(
                'grid min-w-0 items-center gap-x-3 gap-y-2 rounded-xl p-3 @min-[640px]:content-start',
                isOverdue ? 'bg-danger-soft' : 'bg-background',
              )}
            >
              <dt
                className={cn(
                  'typography--body-sm flex items-center gap-2 font-medium',
                  isOverdue ? 'text-danger-soft-foreground' : 'text-muted',
                )}
              >
                <Icon
                  size={20}
                  strokeWidth={1.75}
                  className="shrink-0"
                  aria-hidden="true"
                />

                {label}
              </dt>

              <dd className="text-xl font-semibold tracking-tight wrap-anywhere text-foreground tabular-nums @min-[800px]:text-2xl">
                {formatCOP(amount)}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section
        aria-labelledby="obligations-distribution"
        className={cn(sectionClassName, 'flex flex-col gap-4')}
      >
        <header className="space-y-1">
          <Typography
            type="h2"
            id="obligations-distribution"
            className="font-semibold"
          >
            Pagos pendientes por categoría
          </Typography>

          <p className="typography--body-xs text-muted">
            Distribución de tus pagos pendientes
          </p>
        </header>

        {metrics.distribution.length > 0 ? (
          <DistributionBars items={metrics.distribution} />
        ) : (
          <DashboardEmptyState
            variant="projection"
            title="Sin datos de distribución"
            description="Todavía no hay importes para mostrar por categoría."
          />
        )}
      </section>
    </div>
  );
}
