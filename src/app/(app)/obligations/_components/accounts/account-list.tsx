'use client';

import { Input, Tabs, Typography } from '@heroui/react';
import {
  IconArrowsLeftRight,
  IconFilter,
  IconFilterOff,
  IconLoader2,
  IconPlus,
  IconSearch,
  IconWallet,
} from '@tabler/icons-react';
import type { Route } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
} from 'react';

import { IllustratedEmptyState } from '@/components/illustrated-empty-state';
import { ResultsUpdating } from '@/components/results-updating';
import {
  type ObligationsListParams,
  obligationsHref,
} from '@/modules/obligations/list-filters';
import type { ObligationsListRow } from '@/modules/obligations/read-contracts';

import { ObligationsFilter } from '../obligations-filter';
import { ObligationsPagination } from '../obligations-pagination';
import { AccountCard } from './account-card';

const directionOptions = [
  { id: 'all', label: 'Todos' },
  { id: 'ACCOUNT_PAYABLE', label: 'Por pagar' },
  { id: 'ACCOUNT_RECEIVABLE', label: 'Por cobrar' },
];

const statusOptions = [
  { id: 'all', label: 'Todos' },
  { id: 'pending', label: 'Pendientes' },
  { id: 'overdue', label: 'Vencidas' },
  { id: 'rescheduled', label: 'Reprogramadas' },
  { id: 'paid', label: 'Finalizadas' },
];

interface AccountsListProps {
  navigation: ReactNode;
  accounts: readonly Extract<ObligationsListRow, { kind: 'account' }>[];
  today: string;
  filters: ObligationsListParams;
  totalCount: number;
  filteredCount: number;
}

export const AccountsList = ({
  navigation,
  accounts,
  today,
  filters,
  totalCount,
  filteredCount,
}: AccountsListProps) => {
  const router = useRouter();
  const [isUpdating, startUpdate] = useTransition();
  const [search, setSearch] = useState(filters.search);
  const [isDebouncing, setIsDebouncing] = useState(false);
  const [searchNavigation, setSearchNavigation] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const interaction = useRef<{ active: boolean; href: string | null }>({
    active: false,
    href: null,
  });
  const cancelSearch = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setIsDebouncing(false);
    interaction.current = { active: false, href: null };
  }, []);
  useEffect(() => {
    const current = `${window.location.pathname}${window.location.search}`;
    if (interaction.current.href !== current) {
      cancelSearch();
      setSearch(filters.search);
    }
  }, [filters, cancelSearch]);
  useEffect(() => {
    const onHistoryChange = () => cancelSearch();
    window.addEventListener('popstate', onHistoryChange);
    return () => {
      window.removeEventListener('popstate', onHistoryChange);
      cancelSearch();
    };
  }, [cancelSearch]);
  const direction = filters.direction;
  const status = filters.status;

  const normalizedSearch = filters.search;

  const hasActiveFilters =
    normalizedSearch.length > 0 || direction !== 'all' || status !== 'all';

  const visibleAccounts = accounts;
  const resetHref = obligationsHref({
    ...filters,
    status: 'all',
    direction: 'all',
    search: '',
    page: 1,
  }) as Route;

  const resultCount =
    filteredCount === totalCount
      ? `${totalCount} ${totalCount === 1 ? 'cuenta' : 'cuentas'}`
      : `${filteredCount} de ${totalCount} cuentas`;

  return (
    <section aria-labelledby="accounts-list" className="flex min-w-0 flex-col">
      <div className="flex min-w-0 flex-col gap-3 border-b border-border pb-4 @min-[800px]:flex-row @min-[800px]:flex-wrap @min-[800px]:items-center @min-[800px]:justify-between">
        {navigation}

        {totalCount > 0 && (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <ObligationsFilter
              label="Estado"
              icon={IconFilter}
              value={status}
              options={statusOptions}
              onChange={(value) => {
                cancelSearch();
                setSearchNavigation(false);
                startUpdate(() =>
                  router.push(
                    obligationsHref({
                      ...filters,
                      status: value,
                      page: 1,
                    }) as Route,
                    { scroll: false },
                  ),
                );
              }}
            />

            <ObligationsFilter
              label="Movimiento"
              icon={IconArrowsLeftRight}
              value={direction}
              options={directionOptions}
              onChange={(value) => {
                cancelSearch();
                setSearchNavigation(false);
                startUpdate(() =>
                  router.push(
                    obligationsHref({
                      ...filters,
                      direction: value,
                      page: 1,
                    }) as Route,
                    { scroll: false },
                  ),
                );
              }}
            />

            {hasActiveFilters && (
              <Link
                href={resetHref}
                className="button button--ghost button--sm min-h-9 shrink-0"
              >
                <IconFilterOff size={14} aria-hidden="true" />
                Limpiar
              </Link>
            )}
          </div>
        )}
      </div>

      <Tabs.Panel id="accounts" className="mt-0 min-w-0 p-0">
        <header className="flex flex-wrap items-center justify-between gap-2 py-4">
          <Typography type="h2" id="accounts-list">
            Mis cuentas
          </Typography>

          <ResultsUpdating
            pending={isUpdating || isDebouncing}
            spinner={!searchNavigation && !isDebouncing}
            label={isDebouncing ? 'Preparando búsqueda…' : 'Actualizando…'}
          />
          <span
            aria-live="polite"
            className="typography--body-xs text-muted tabular-nums"
          >
            {resultCount}
          </span>
        </header>

        {totalCount > 0 && (
          <div className="relative mb-4 w-full @min-[640px]:max-w-sm">
            {isDebouncing || (isUpdating && searchNavigation) ? (
              <IconLoader2
                size={16}
                strokeWidth={1.75}
                className="pointer-events-none absolute top-1/2 left-3 z-10 -translate-y-1/2 text-muted motion-safe:animate-spin"
                aria-hidden="true"
              />
            ) : (
              <IconSearch
                size={16}
                strokeWidth={1.75}
                className="pointer-events-none absolute top-1/2 left-3 z-10 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
            )}

            <Input
              type="search"
              aria-label="Buscar cuentas"
              placeholder="Buscar cuentas..."
              value={search}
              onChange={(event) => {
                const value = event.target.value;
                setSearch(value);
                setIsDebouncing(value.trim() !== filters.search);
                if (timer.current) clearTimeout(timer.current);
                timer.current = setTimeout(() => {
                  timer.current = null;
                  setIsDebouncing(false);
                  const href = obligationsHref({
                    ...filters,
                    search: value.trim().slice(0, 120),
                    page: 1,
                  });
                  const current = `${window.location.pathname}${window.location.search}`;
                  if (href === current || href === interaction.current.href)
                    return;
                  const method = interaction.current.active
                    ? 'replace'
                    : 'push';
                  interaction.current = { active: true, href };
                  setSearchNavigation(true);
                  startUpdate(() =>
                    router[method](href as Route, { scroll: false }),
                  );
                }, 350);
              }}
              className="typography--body-sm min-h-10 w-full rounded-xl pl-9"
            />
          </div>
        )}

        {totalCount === 0 ? (
          <IllustratedEmptyState
            icon={IconWallet}
            title="Aún no tienes cuentas"
            description="Organiza el dinero que debes pagar o que tienes pendiente por cobrar."
            className="py-8"
            action={
              <Link
                href="/accounts/new"
                className="button button--primary button--sm"
              >
                <IconPlus size={16} aria-hidden="true" />
                Crear cuenta
              </Link>
            }
          />
        ) : filteredCount === 0 ? (
          <IllustratedEmptyState
            icon={IconSearch}
            title="No encontramos cuentas"
            description="Prueba con otra búsqueda o modifica los filtros seleccionados."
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
          <ul className="grid min-w-0 gap-3 @min-[760px]:grid-cols-2">
            {visibleAccounts.map((account) => (
              <li key={account.id} className="grid min-w-0">
                <AccountCard
                  account={account}
                  today={today}
                  href={obligationsHref(filters, account.id, 'account')}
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
