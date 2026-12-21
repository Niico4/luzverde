'use client';

import { Button, Input, Tabs, Typography } from '@heroui/react';
import {
  IconArrowsLeftRight,
  IconFilter,
  IconFilterOff,
  IconPlus,
  IconSearch,
  IconWallet,
} from '@tabler/icons-react';
import Link from 'next/link';
import { type ReactNode, useState } from 'react';

import { IllustratedEmptyState } from '@/components/illustrated-empty-state';
import type { ObligationAccount } from '@/modules/obligations/read-contracts';

import { ObligationsFilter } from '../obligations-filter';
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

const normalizeSearch = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('es')
    .trim();

const getAccountStatus = (account: ObligationAccount, today: string) => {
  if (account.state === 'paid') return 'paid';

  if (account.due_date < today) return 'overdue';

  if (account.state === 'rescheduled') {
    return 'rescheduled';
  }

  return 'pending';
};

interface AccountsListProps {
  navigation: ReactNode;
  accounts: readonly ObligationAccount[];
  today: string;
}

export const AccountsList = ({
  navigation,
  accounts,
  today,
}: AccountsListProps) => {
  const [search, setSearch] = useState('');
  const [direction, setDirection] = useState('all');
  const [status, setStatus] = useState('all');

  const normalizedSearch = normalizeSearch(search);

  const hasActiveFilters =
    normalizedSearch.length > 0 || direction !== 'all' || status !== 'all';

  const resetFilters = () => {
    setSearch('');
    setDirection('all');
    setStatus('all');
  };

  const visibleAccounts = accounts.filter((account) => {
    if (direction !== 'all' && account.type !== direction) {
      return false;
    }

    if (status !== 'all' && getAccountStatus(account, today) !== status) {
      return false;
    }

    if (!normalizedSearch) return true;

    const searchableFields = [
      account.title,
      account.counterparty_name,
      account.category?.name,
    ];

    return searchableFields.some(
      (field) => field && normalizeSearch(field).includes(normalizedSearch),
    );
  });

  const resultCount =
    visibleAccounts.length === accounts.length
      ? `${accounts.length} ${accounts.length === 1 ? 'cuenta' : 'cuentas'}`
      : `${visibleAccounts.length} de ${accounts.length} cuentas`;

  return (
    <section aria-labelledby="accounts-list" className="flex min-w-0 flex-col">
      <div className="flex min-w-0 flex-col gap-3 border-b border-border pb-4 @min-[800px]:flex-row @min-[800px]:flex-wrap @min-[800px]:items-center @min-[800px]:justify-between">
        {navigation}

        {accounts.length > 0 && (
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

            {hasActiveFilters && (
              <Button
                size="sm"
                variant="ghost"
                onPress={resetFilters}
                className="min-h-9 shrink-0"
              >
                <IconFilterOff size={14} aria-hidden="true" />
                Limpiar
              </Button>
            )}
          </div>
        )}
      </div>

      <Tabs.Panel id="accounts" className="mt-0 min-w-0 p-0">
        <header className="flex flex-wrap items-center justify-between gap-2 py-4">
          <Typography type="h2" id="accounts-list">
            Mis cuentas
          </Typography>

          <span
            aria-live="polite"
            className="typography--body-xs text-muted tabular-nums"
          >
            {resultCount}
          </span>
        </header>

        {accounts.length > 0 && (
          <div className="relative mb-4 w-full @min-[640px]:max-w-sm">
            <IconSearch
              size={16}
              strokeWidth={1.75}
              className="pointer-events-none absolute top-1/2 left-3 z-10 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />

            <Input
              type="search"
              aria-label="Buscar cuentas"
              placeholder="Buscar cuentas..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="typography--body-sm min-h-10 w-full rounded-xl pl-9"
            />
          </div>
        )}

        {accounts.length === 0 ? (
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
        ) : visibleAccounts.length === 0 ? (
          <IllustratedEmptyState
            icon={IconSearch}
            title="No encontramos cuentas"
            description="Prueba con otra búsqueda o modifica los filtros seleccionados."
            className="py-8"
            action={
              <Button size="sm" variant="outline" onPress={resetFilters}>
                Limpiar filtros
              </Button>
            }
          />
        ) : (
          <ul className="grid min-w-0 gap-3 @min-[760px]:grid-cols-2">
            {visibleAccounts.map((account) => (
              <li key={account.id} className="grid min-w-0">
                <AccountCard account={account} today={today} />
              </li>
            ))}
          </ul>
        )}
      </Tabs.Panel>
    </section>
  );
};
