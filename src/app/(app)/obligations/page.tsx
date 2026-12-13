import {
  IconArrowRight,
  IconCreditCard,
  IconPlus,
  IconWallet,
} from '@tabler/icons-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import {
  AccountProgress,
  ObligationCard,
} from '@/components/finance/obligation-card';
import { NotificationLink } from '@/components/layout/nav/notification-link';
import { ButtonLink } from '@/components/ui/button';
import { Badge, EmptyState, SectionHeader } from '@/components/ui/card';
import { formatDateLong } from '@/lib/dates';
import { formatCOP, money, sumMoney } from '@/lib/money';
import { getFinanceSnapshot } from '@/modules/finance/queries';
import { getUnreadNotificationCount } from '@/modules/notifications/queries';

export const metadata: Metadata = { title: 'Obligaciones' };

const views = [
  { key: 'todo', label: 'Todo' },
  { key: 'creditos', label: 'Créditos' },
  { key: 'cuentas', label: 'Cuentas' },
];

export default async function ObligationsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const [{ view = 'todo' }, snapshot, unread] = await Promise.all([
    searchParams,
    getFinanceSnapshot(),
    getUnreadNotificationCount(),
  ]);
  const { metrics, today } = snapshot;
  const activeView = views.some((item) => item.key === view) ? view : 'todo';

  return (
    <div className="pb-6">
      <header className="mb-5 flex items-start justify-between gap-4 pt-2">
        <div>
          <h1 className="text-[26px] font-bold tracking-[-0.02em]">
            Obligaciones
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            Pagos y cobros ordenados por fecha.
          </p>
        </div>
        <NotificationLink notificationSummary={unread} />
      </header>

      <div className="mb-4 flex gap-2">
        <ButtonLink
          href="/credits/new"
          size="sm"
          variant="outline"
          className="flex-1"
        >
          <IconPlus size={16} /> Crédito
        </ButtonLink>
        <ButtonLink
          href="/accounts/new"
          size="sm"
          variant="outline"
          className="flex-1"
        >
          <IconPlus size={16} /> Cuenta
        </ButtonLink>
      </div>
      <div className="summary-strip">
        <div>
          <p className="text-[11px] text-ink-soft">Por pagar</p>
          <p className="mt-1 text-[15px] font-semibold">
            {formatCOP(metrics.payablePending)}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-ink-soft">Por cobrar</p>
          <p className="mt-1 text-[15px] font-semibold text-income">
            {formatCOP(metrics.receivablePending)}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-ink-soft">Vencido</p>
          <p
            className={`mt-1 text-[15px] font-semibold ${money(metrics.overdueAmount).gt(0) ? 'text-error' : ''}`}
          >
            {formatCOP(metrics.overdueAmount)}
          </p>
        </div>
      </div>

      <div
        className="mt-5 flex gap-2 overflow-x-auto no-scrollbar"
        role="navigation"
        aria-label="Filtrar obligaciones"
      >
        {views.map((item) => {
          const active = activeView === item.key;
          return (
            <Link
              key={item.key}
              href={
                item.key === 'todo'
                  ? '/obligations'
                  : `/obligations?view=${item.key}`
              }
              aria-current={active ? 'page' : undefined}
              className={`inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-medium ${
                active
                  ? 'bg-brand text-white'
                  : 'bg-surface-subtle text-ink-soft'
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </div>

      {activeView === 'todo' ? (
        <section className="mt-6">
          <SectionHeader
            title="Agenda de pagos y cobros"
            action={
              <span className="text-[12px] text-ink-soft">
                {metrics.upcomingObligations.length} registros
              </span>
            }
          />
          <div className="space-y-2.5">
            {metrics.upcomingObligations.length > 0 ? (
              metrics.upcomingObligations.map((obligation) => (
                <ObligationCard
                  key={`${obligation.kind}-${obligation.id}`}
                  obligation={obligation}
                  today={today}
                />
              ))
            ) : (
              <EmptyState
                icon={<IconPlus size={24} />}
                title="Nada pendiente por ahora"
                description="Cuando crees un crédito o una cuenta simple, aparecerá aquí con su fecha y estado."
              />
            )}
          </div>
        </section>
      ) : null}

      {activeView === 'creditos' ? (
        <section className="mt-6">
          <SectionHeader title="Créditos" />
          <div className="space-y-2.5">
            {snapshot.credits.length > 0 ? (
              snapshot.credits.map((credit) => {
                const installments = snapshot.installments.filter(
                  (installment) => installment.credit_id === credit.id,
                );
                const paid = installments.filter(
                  (installment) =>
                    installment.state === 'paid' ||
                    installment.state === 'paid_late',
                ).length;
                const pending = installments.filter(
                  (installment) =>
                    installment.state === 'pending' ||
                    installment.state === 'overdue',
                );
                const next = pending[0];
                return (
                  <Link
                    key={credit.id}
                    href={`/credits/${credit.id}`}
                    className="border-line hover:bg-surface-subtle block border-b py-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="flex size-9 items-center justify-center rounded-xl bg-brand/10 text-brand-dark">
                            <IconCreditCard size={19} />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[15px] font-semibold">
                              {credit.title}
                            </p>
                            <p className="text-ink-soft truncate text-[12px]">
                              {credit.creditor_name || 'Sin entidad'} ·{' '}
                              {credit.installment_count} cuotas
                            </p>
                          </div>
                        </div>
                      </div>
                      <Badge
                        tone={
                          credit.state === 'liquidated'
                            ? 'success'
                            : credit.state === 'completed'
                              ? 'success'
                              : 'brand'
                        }
                      >
                        {credit.state === 'liquidated'
                          ? 'Liquidado'
                          : credit.state === 'completed'
                            ? 'Completado'
                            : 'Activo'}
                      </Badge>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
                      <div>
                        <p className="text-ink-soft">Saldo pendiente</p>
                        <p className="mt-0.5 font-semibold">
                          {formatCOP(
                            sumMoney(
                              pending,
                              (installment) => installment.total_amount,
                            ),
                          )}
                        </p>
                      </div>
                      <div>
                        <p className="text-ink-soft">
                          {next
                            ? `Próxima cuota ${next.installment_number}`
                            : 'Estado'}
                        </p>
                        <p className="mt-0.5 font-medium">
                          {next
                            ? `${formatCOP(next.total_amount)} · ${formatDateLong(next.due_date)}`
                            : 'Sin cuotas pendientes'}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <div className="flex-1">
                        <AccountProgress
                          value={
                            installments.length > 0
                              ? (paid / installments.length) * 100
                              : 0
                          }
                        />
                      </div>
                      <IconArrowRight size={18} className="text-ink-faint" />
                    </div>
                  </Link>
                );
              })
            ) : (
              <EmptyState
                icon={<IconCreditCard size={24} />}
                title="Sin créditos"
                description="Crea un crédito con cuotas, tasa e hitos de pago para ver su plan de amortización."
              />
            )}
          </div>
        </section>
      ) : null}

      {activeView === 'cuentas' ? (
        <section className="mt-6">
          <SectionHeader title="Cuentas simples" />
          <div className="space-y-2.5">
            {snapshot.accounts.length > 0 ? (
              snapshot.accounts.map((account) => (
                <Link
                  key={account.id}
                  href={`/accounts/${account.id}`}
                  className="border-line hover:bg-surface-subtle block border-b py-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex size-9 items-center justify-center rounded-xl bg-mint-soft text-brand-dark">
                        <IconWallet size={19} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[15px] font-semibold">
                          {account.title}
                        </p>
                        <p className="text-ink-soft truncate text-[12px]">
                          {account.counterparty_name || 'Sin contraparte'} ·{' '}
                          {formatDateLong(account.due_date)}
                        </p>
                      </div>
                    </div>
                    <Badge
                      tone={
                        account.state === 'paid'
                          ? 'success'
                          : account.state === 'overdue'
                            ? 'danger'
                            : account.state === 'rescheduled'
                              ? 'info'
                              : 'warning'
                      }
                    >
                      {account.state === 'paid'
                        ? 'Pagada'
                        : account.state === 'overdue'
                          ? 'Vencida'
                          : account.state === 'rescheduled'
                            ? 'Reprogramada'
                            : 'Pendiente'}
                    </Badge>
                  </div>
                  <div className="mt-3 flex items-end justify-between gap-3">
                    <div>
                      <p className="text-[11px] text-ink-soft">
                        {account.type === 'ACCOUNT_RECEIVABLE'
                          ? 'Por cobrar'
                          : 'Saldo pendiente'}
                      </p>
                      <p className="text-[16px] font-semibold">
                        {formatCOP(account.remaining_balance)}
                      </p>
                    </div>
                    <div className="w-1/2">
                      <AccountProgress
                        value={money(account.initial_amount)
                          .minus(account.remaining_balance)
                          .div(account.initial_amount)
                          .mul(100)
                          .toNumber()}
                      />
                    </div>
                  </div>
                </Link>
              ))
            ) : (
              <EmptyState
                icon={<IconWallet size={24} />}
                title="Sin cuentas simples"
                description="Registra una deuda o un cobro único con su fecha de vencimiento."
              />
            )}
          </div>
        </section>
      ) : null}
    </div>
  );
}
