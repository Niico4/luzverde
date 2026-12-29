'use client';

import { Typography } from '@heroui/react';
import {
  IconArrowsDownUp,
  IconArrowsLeftRight,
  IconCalendarCheck,
  IconFilter,
  IconFilterOff,
  IconSearch,
} from '@tabler/icons-react';
import type { Route } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ReactNode, useTransition } from 'react';

import { IllustratedEmptyState } from '@/components/illustrated-empty-state';
import { ResultsUpdating } from '@/components/results-updating';
import type { ObligationItem } from '@/modules/finance/types';
import {
  type ObligationsListParams,
  obligationsHref,
} from '@/modules/obligations/list-filters';

import { ObligationCard } from './obligations-card';
import { ObligationsFilter } from './obligations-filter';
import { ObligationsPagination } from './obligations-pagination';

const statusOptions = [
  { id: 'all', label: 'Todos' },
  { id: 'overdue', label: 'Vencidos' },
  { id: 'today', label: 'Hoy' },
  { id: 'upcoming', label: 'Próximos' },
];

const directionOptions = [
  { id: 'all', label: 'Todos' },
  { id: 'OUTFLOW', label: 'Por pagar' },
  { id: 'INFLOW', label: 'Por cobrar' },
];

const sortOptions = [
  { id: 'asc', label: 'Más antigua' },
  { id: 'desc', label: 'Más reciente' },
];

interface ObligationsAgendaProps {
  navigation: ReactNode;
  obligations: readonly ObligationItem[];
  today: string;
  filters: ObligationsListParams;
  totalCount: number;
  filteredCount: number;
}

export const ObligationsAgenda = ({
  navigation,
  obligations,
  today,
  filters,
  totalCount,
  filteredCount,
}: ObligationsAgendaProps) => {
  const router = useRouter();
  const [isUpdating, startUpdate] = useTransition();
  const { status, direction, sort } = filters;

  const hasActiveFilters =
    status !== 'all' || direction !== 'all' || sort !== 'asc';

  const resetHref = obligationsHref({
    ...filters,
    status: 'all',
    direction: 'all',
    sort: 'asc',
    page: 1,
  }) as Route;
  const visibleObligations = obligations;

  const resultCount =
    filteredCount === totalCount
      ? `${totalCount} pendientes`
      : `${filteredCount} de ${totalCount} pendientes`;

  return (
    <section
      aria-labelledby="obligations-agenda"
      className="flex min-w-0 flex-col"
    >
      <div className="flex min-w-0 flex-col gap-3 border-b border-border pb-4 @min-[800px]:flex-row @min-[800px]:flex-wrap @min-[800px]:items-center @min-[800px]:justify-between">
        {navigation}

        {totalCount > 0 && (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <ObligationsFilter
              label="Estado"
              icon={IconFilter}
              value={status}
              options={statusOptions}
              onChange={(value) =>
                startUpdate(() =>
                  router.push(
                    obligationsHref({
                      ...filters,
                      status: value,
                      page: 1,
                    }) as Route,
                    { scroll: false },
                  ),
                )
              }
            />

            <ObligationsFilter
              label="Movimiento"
              icon={IconArrowsLeftRight}
              value={direction}
              options={directionOptions}
              onChange={(value) =>
                startUpdate(() =>
                  router.push(
                    obligationsHref({
                      ...filters,
                      direction: value,
                      page: 1,
                    }) as Route,
                    { scroll: false },
                  ),
                )
              }
            />

            <ObligationsFilter
              label="Orden"
              icon={IconArrowsDownUp}
              value={sort}
              options={sortOptions}
              onChange={(value) =>
                startUpdate(() =>
                  router.push(
                    obligationsHref({
                      ...filters,
                      sort: value as 'asc' | 'desc',
                      page: 1,
                    }) as Route,
                    { scroll: false },
                  ),
                )
              }
            />

            {hasActiveFilters && (
              <Link
                href={resetHref}
                className="button button--ghost button--md min-h-10 shrink-0"
              >
                <IconFilterOff size={16} aria-hidden="true" />
                Limpiar
              </Link>
            )}
          </div>
        )}
      </div>

      <header className="flex flex-wrap items-center justify-between gap-2 py-4">
        <Typography type="h2" id="obligations-agenda">
          Agenda de pagos y cobros
        </Typography>

        <ResultsUpdating pending={isUpdating} />
        <span
          aria-live="polite"
          className="typography--body-xs text-muted tabular-nums"
        >
          {resultCount}
        </span>
      </header>

      {totalCount === 0 ? (
        <IllustratedEmptyState
          icon={IconCalendarCheck}
          title="Nada pendiente por ahora"
          description="No tienes pagos ni cobros pendientes."
          className="py-8"
        />
      ) : filteredCount === 0 ? (
        <IllustratedEmptyState
          icon={IconSearch}
          title="No encontramos movimientos"
          description="Prueba con otros filtros para encontrar lo que buscas."
          className="py-8"
          action={
            <Link
              href={resetHref}
              className="button button--outline button--sm"
            >
              Limpiar filtros
            </Link>
          }
        />
      ) : (
        <ul className="space-y-2">
          {visibleObligations.map((obligation) => (
            <li key={`${obligation.kind}-${obligation.id}`}>
              <ObligationCard obligation={obligation} today={today} />
            </li>
          ))}
        </ul>
      )}
      <ObligationsPagination filters={filters} total={filteredCount} />
    </section>
  );
};
