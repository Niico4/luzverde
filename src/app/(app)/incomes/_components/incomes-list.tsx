import { Tabs, Typography } from '@heroui/react';
import { IconCoin, IconPlus, IconSearch } from '@tabler/icons-react';
import type { Route } from 'next';
import Link from 'next/link';

import { IllustratedEmptyState } from '@/components/illustrated-empty-state';
import { NavigationPendingHint } from '@/components/navigation-pending-hint';
import type { IncomeItem } from '@/modules/finance/types';
import { type IncomeFilters, incomeHref } from '@/modules/incomes/filters';

import { IncomeTabs } from './incomes-navigation';
import { IncomePagination } from './incomes-pagination';
import { IncomeRow } from './incomes-row';
import { IncomeToolbar } from './incomes-toolbar';

interface IncomeListProps {
  incomes: readonly IncomeItem[];
  totalCount: number;
  filteredCount: number;
  page: number;
  today: string;
  filters: IncomeFilters;
}

export const IncomeList = ({
  incomes,
  totalCount,
  filteredCount,
  page,
  today,
  filters,
}: IncomeListProps) => {
  const { state, type } = filters;

  const hasIncomes = totalCount > 0;
  const hasFilters = state !== 'all';

  const resultCount = `${filteredCount} ${
    filteredCount === 1 ? 'ingreso' : 'ingresos'
  }`;

  const emptyTitle =
    type === 'recurring'
      ? 'No hay ingresos recurrentes'
      : type === 'single'
        ? 'No hay ingresos únicos'
        : 'Todavía no hay ingresos';

  const emptyDescription =
    type === 'recurring'
      ? 'Organiza el dinero que esperas recibir periódicamente.'
      : type === 'single'
        ? 'Registra el dinero que esperas recibir una sola vez.'
        : 'Registra el dinero que esperas recibir y ten presente cuándo llegará.';

  return (
    <section
      aria-labelledby="incomes-list"
      className="flex min-w-0 flex-col rounded-2xl border border-border bg-surface p-4"
    >
      <IncomeTabs activeType={type} state={state}>
        <div className="border-b border-border pb-4">
          <IncomeToolbar state={state} type={type} />
        </div>

        <Tabs.Panel id={type} className="min-w-0 p-0">
          <header className="flex flex-wrap items-center justify-between gap-2 py-4">
            <Typography type="h2" id="incomes-list">
              Tus ingresos
            </Typography>

            <span
              aria-live="polite"
              className="typography--body-xs text-muted tabular-nums"
            >
              {resultCount}
            </span>
          </header>

          {!hasIncomes ? (
            <IllustratedEmptyState
              icon={IconCoin}
              title="Todavía no hay ingresos"
              description="Registra el dinero que esperas recibir y ten presente cuándo llegará."
              className="py-8"
              action={
                <Link
                  href="/incomes/new"
                  className="button button--outline button--sm"
                >
                  <IconPlus size={16} aria-hidden="true" />
                  Nuevo ingreso
                </Link>
              }
            />
          ) : filteredCount === 0 && hasFilters ? (
            <IllustratedEmptyState
              icon={IconSearch}
              title="No encontramos ingresos"
              description="Prueba con otros filtros para encontrar lo que buscas."
              className="py-8"
              action={
                <Link
                  href={incomeHref('all', type) as Route}
                  scroll={false}
                  className="button button--outline button--sm"
                >
                  Limpiar filtros
                </Link>
              }
            />
          ) : filteredCount === 0 ? (
            <IllustratedEmptyState
              icon={IconCoin}
              title={emptyTitle}
              description={emptyDescription}
              className="py-8"
              action={
                <Link
                  href="/incomes/new"
                  className="button button--outline button--sm"
                >
                  <IconPlus size={16} aria-hidden="true" />
                  Nuevo ingreso
                </Link>
              }
            />
          ) : (
            <ul className="divide-y divide-border">
              {incomes.map((income) => (
                <li key={income.id} className="min-w-0">
                  <Link
                    href={incomeHref(state, type, income.id, page) as Route}
                    prefetch={false}
                    aria-label={`Ver detalle: ${income.title}`}
                    className="relative block min-w-0 rounded-lg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
                  >
                    <NavigationPendingHint />
                    <IncomeRow income={income} today={today} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <IncomePagination
            page={page}
            total={filteredCount}
            filters={filters}
          />
        </Tabs.Panel>
      </IncomeTabs>
    </section>
  );
};
