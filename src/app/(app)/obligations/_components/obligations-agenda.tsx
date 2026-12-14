'use client';

import { Button, Typography } from '@heroui/react';
import {
  IconArrowsDownUp,
  IconArrowsLeftRight,
  IconCalendarCheck,
  IconFilter,
  IconFilterOff,
  IconSearch,
} from '@tabler/icons-react';
import { type ReactNode, useState } from 'react';

import { IllustratedEmptyState } from '@/components/illustrated-empty-state';
import type { ObligationItem } from '@/modules/finance/types';

import { ObligationCard } from './obligations-card';
import { ObligationsFilter } from './obligations-filter';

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
}

export const ObligationsAgenda = ({
  navigation,
  obligations,
  today,
}: ObligationsAgendaProps) => {
  const [status, setStatus] = useState('all');
  const [direction, setDirection] = useState('all');
  const [sort, setSort] = useState('asc');

  const hasActiveFilters =
    status !== 'all' || direction !== 'all' || sort !== 'asc';

  const resetFilters = () => {
    setStatus('all');
    setDirection('all');
    setSort('asc');
  };

  const visibleObligations = obligations
    .filter((obligation) => {
      if (direction !== 'all' && obligation.direction !== direction) {
        return false;
      }

      if (status === 'overdue') {
        return obligation.state === 'overdue';
      }

      if (status === 'today') {
        return obligation.state === 'today';
      }

      if (status === 'upcoming') {
        return obligation.dueDate > today;
      }

      return true;
    })
    .sort((a, b) => {
      const comparison = a.dueDate.localeCompare(b.dueDate);

      return sort === 'asc' ? comparison : -comparison;
    });

  const resultCount =
    visibleObligations.length === obligations.length
      ? `${obligations.length} pendientes`
      : `${visibleObligations.length} de ${obligations.length} pendientes`;

  return (
    <section
      aria-labelledby="obligations-agenda"
      className="flex min-w-0 flex-col"
    >
      <div className="flex min-w-0 flex-col gap-3 border-b border-border pb-4 @min-[800px]:flex-row @min-[800px]:flex-wrap @min-[800px]:items-center @min-[800px]:justify-between">
        {navigation}

        {obligations.length > 0 && (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <ObligationsFilter
              label="Estado"
              icon={IconFilter}
              value={status}
              options={statusOptions}
              onChange={setStatus}
            />

            <ObligationsFilter
              label="Movimiento"
              icon={IconArrowsLeftRight}
              value={direction}
              options={directionOptions}
              onChange={setDirection}
            />

            <ObligationsFilter
              label="Orden"
              icon={IconArrowsDownUp}
              value={sort}
              options={sortOptions}
              onChange={setSort}
            />

            {hasActiveFilters && (
              <Button
                variant="ghost"
                onPress={resetFilters}
                className="min-h-10 shrink-0"
              >
                <IconFilterOff size={16} aria-hidden="true" />
                Limpiar
              </Button>
            )}
          </div>
        )}
      </div>

      <header className="flex flex-wrap items-center justify-between gap-2 py-4">
        <Typography type="h2" id="obligations-agenda">
          Agenda de pagos y cobros
        </Typography>

        <span
          aria-live="polite"
          className="typography--body-xs text-muted tabular-nums"
        >
          {resultCount}
        </span>
      </header>

      {obligations.length === 0 ? (
        <IllustratedEmptyState
          icon={IconCalendarCheck}
          title="Nada pendiente por ahora"
          description="No tienes pagos ni cobros pendientes."
          className="py-8"
        />
      ) : visibleObligations.length === 0 ? (
        <IllustratedEmptyState
          icon={IconSearch}
          title="No encontramos movimientos"
          description="Prueba con otros filtros para encontrar lo que buscas."
          className="py-8"
          action={
            <Button size="sm" variant="outline" onPress={resetFilters}>
              Limpiar filtros
            </Button>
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
    </section>
  );
};
