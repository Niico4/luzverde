import { IconCoin, IconPlus } from '@tabler/icons-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { IncomeRow } from '@/components/finance/income-row';
import { NotificationLink } from '@/components/layout/nav/notification-link';
import { ButtonLink } from '@/components/ui/button';
import { Badge, EmptyState, SectionHeader } from '@/components/ui/card';
import { formatCOP, sumMoney } from '@/lib/money';
import { getIncomeSnapshot } from '@/modules/finance/queries';
import {
  incomeFilters,
  incomeHref,
  incomeStates,
  incomeTypes,
} from '@/modules/incomes/filters';
import { getUnreadNotificationCount } from '@/modules/notifications/queries';

export const metadata: Metadata = { title: 'Ingresos' };

export default async function IncomesPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; tipo?: string }>;
}) {
  const [params, snapshot, unread] = await Promise.all([
    searchParams,
    getIncomeSnapshot(),
    getUnreadNotificationCount(),
  ]);
  const { receivedThisMonth } = snapshot;
  const { state, type } = incomeFilters(params);
  const incomes = snapshot.incomes.filter(
    (income) =>
      (state === 'todos' ||
        income.state === (state === 'recibidos' ? 'received' : 'pending')) &&
      (type === 'todos' || income.isRecurring === (type === 'recurrentes')),
  );
  const filtered = snapshot.incomes.length > 0 && incomes.length === 0;

  return (
    <div className="pb-6">
      <header className="mb-5 flex items-start justify-between gap-4 pt-2">
        <div>
          <h1 className="text-[26px] font-bold tracking-[-0.02em]">Ingresos</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Lo que entra y lo que esperas recibir.
          </p>
        </div>
        <NotificationLink notificationSummary={unread} />
      </header>

      <div className="mb-4 flex gap-2">
        <ButtonLink href="/incomes/new" size="sm">
          <IconPlus size={16} /> Nuevo ingreso
        </ButtonLink>
      </div>
      <div className="summary-strip">
        <div>
          <p className="text-[11px] text-ink-soft">
            Ingresos recibidos este mes
          </p>
          <p className="mt-1 text-[19px] font-semibold text-income">
            {formatCOP(receivedThisMonth)}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-ink-soft">Por recibir</p>
          <p className="mt-1 text-[19px] font-semibold">
            {formatCOP(
              sumMoney(
                snapshot.incomes.filter((income) => income.state === 'pending'),
                (income) => income.amount,
              ),
            )}
          </p>
        </div>
      </div>

      <div className="mt-5 border-b border-line pb-2">
        {[
          { label: 'Estado', options: incomeStates, current: state },
          { label: 'Tipo', options: incomeTypes, current: type },
        ].map((group) => (
          <nav
            key={group.label}
            aria-label={group.label}
            className="flex flex-wrap items-center gap-x-2"
          >
            <span className="w-12 text-xs text-ink-soft">{group.label}</span>
            {group.options.map((item) => (
              <Link
                key={item.key}
                href={
                  group.label === 'Estado'
                    ? incomeHref(item.key, type)
                    : incomeHref(state, item.key)
                }
                aria-current={group.current === item.key ? 'page' : undefined}
                className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm text-ink-soft aria-[current=page]:font-semibold aria-[current=page]:text-brand-dark aria-[current=page]:bg-mint-soft"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        ))}
      </div>

      <section className="mt-6">
        <SectionHeader
          title="Movimientos de ingreso"
          action={<Badge tone="brand">{incomes.length}</Badge>}
        />
        <div className="divide-y divide-line">
          {incomes.length === 0 ? (
            <EmptyState
              icon={<IconCoin size={24} />}
              title={filtered ? 'Sin coincidencias' : 'Todavía no hay ingresos'}
              description={
                filtered
                  ? 'Prueba otro estado o tipo de ingreso.'
                  : 'Registra tu primer ingreso para verlo en tu agenda.'
              }
              action={
                filtered ? (
                  <ButtonLink href="/incomes" size="sm">
                    Quitar filtros
                  </ButtonLink>
                ) : undefined
              }
            />
          ) : (
            incomes.map((income) => (
              <Link
                className="block"
                key={income.id}
                href={incomeHref(state, type, income.id)}
                aria-label={`Ver detalle: ${income.title}`}
              >
                <IncomeRow income={income} />
              </Link>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
