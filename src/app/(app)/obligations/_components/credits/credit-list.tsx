'use client';

import { Tabs, Typography } from '@heroui/react';
import {
  IconCreditCard,
  IconFilter,
  IconFilterOff,
  IconPlus,
  IconSearch,
} from '@tabler/icons-react';
import type { Route } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ReactNode, useTransition } from 'react';

import { IllustratedEmptyState } from '@/components/illustrated-empty-state';
import { ResultsUpdating } from '@/components/results-updating';
import {
  type ObligationsListParams,
  obligationsHref,
} from '@/modules/obligations/list-filters';
import type { ObligationsListRow } from '@/modules/obligations/read-contracts';

import { ObligationsFilter } from '../obligations-filter';
import { ObligationsPagination } from '../obligations-pagination';
import { CreditCard } from './credit-card';

const statusOptions = [
  { id: 'all', label: 'Todos' },
  { id: 'active', label: 'Activos' },
  { id: 'completed', label: 'Completados' },
  { id: 'liquidated', label: 'Liquidados' },
];

interface CreditsListProps {
  navigation: ReactNode;
  credits: readonly Extract<ObligationsListRow, { kind: 'credit' }>[];
  today: string;
  filters: ObligationsListParams;
  totalCount: number;
  filteredCount: number;
}

export const CreditsList = ({
  navigation,
  credits,
  today,
  filters,
  totalCount,
  filteredCount,
}: CreditsListProps) => {
  const router = useRouter();
  const [isUpdating, startUpdate] = useTransition();
  const status = filters.status;

  const hasActiveFilters = status !== 'all';

  const visibleCredits = credits;

  const resultCount =
    filteredCount === totalCount
      ? `${totalCount} ${totalCount === 1 ? 'crédito' : 'créditos'}`
      : `${filteredCount} de ${totalCount} créditos`;

  return (
    <section aria-labelledby="credits-list" className="flex min-w-0 flex-col">
      <div className="flex min-w-0 flex-col gap-3 border-b border-border pb-4 @min-[640px]:flex-row @min-[640px]:flex-wrap @min-[640px]:items-center @min-[640px]:justify-between">
        {navigation}

        {totalCount > 0 && (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <ObligationsFilter
              label="Estado"
              icon={IconFilter}
              value={status}
              options={statusOptions}
              onChange={(next) => {
                startUpdate(() =>
                  router.push(
                    obligationsHref({
                      ...filters,
                      status: next,
                      page: 1,
                    }) as Route,
                    { scroll: false },
                  ),
                );
              }}
            />

            {hasActiveFilters && (
              <Link
                href={
                  obligationsHref({
                    ...filters,
                    status: 'all',
                    page: 1,
                  }) as Route
                }
                className="button button--ghost button--sm min-h-9 shrink-0"
              >
                <IconFilterOff size={14} aria-hidden="true" />
                Limpiar
              </Link>
            )}
          </div>
        )}
      </div>

      <Tabs.Panel id="credits" className="mt-0 min-w-0 p-0">
        <header className="flex flex-wrap items-center justify-between gap-2 py-4">
          <Typography type="h2" id="credits-list">
            Mis créditos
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
            icon={IconCreditCard}
            title="Aún no tienes créditos"
            description="Registra un crédito para organizar sus cuotas y hacer seguimiento a tus pagos."
            className="py-8"
            action={
              <Link
                href="/credits/new"
                className="button button--primary button--sm"
              >
                <IconPlus size={16} aria-hidden="true" />
                Crear crédito
              </Link>
            }
          />
        ) : filteredCount === 0 ? (
          <IllustratedEmptyState
            icon={IconSearch}
            title="No encontramos créditos"
            description="Prueba con otro estado para encontrar lo que buscas."
            className="py-8"
            action={
              <Link
                href={
                  obligationsHref({
                    ...filters,
                    status: 'all',
                    page: 1,
                  }) as Route
                }
                className="button button--outline button--sm"
              >
                Limpiar filtros
              </Link>
            }
          />
        ) : (
          <ul className="grid min-w-0 gap-3 @min-[760px]:grid-cols-2">
            {visibleCredits.map((credit) => (
              <li key={credit.id} className="grid min-w-0">
                <CreditCard
                  credit={credit}
                  today={today}
                  href={obligationsHref(filters, credit.id, 'credit')}
                />
              </li>
            ))}
          </ul>
        )}
        <ObligationsPagination filters={filters} total={filteredCount} />
      </Tabs.Panel>
    </section>
  );
};
