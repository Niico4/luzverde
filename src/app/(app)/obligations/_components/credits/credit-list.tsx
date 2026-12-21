'use client';

import { Button, Tabs, Typography } from '@heroui/react';
import {
  IconCreditCard,
  IconFilter,
  IconFilterOff,
  IconPlus,
  IconSearch,
} from '@tabler/icons-react';
import Link from 'next/link';
import { type ReactNode, useState } from 'react';

import { IllustratedEmptyState } from '@/components/illustrated-empty-state';
import type {
  ObligationCredit,
  ObligationInstallment,
} from '@/modules/obligations/read-contracts';

import { ObligationsFilter } from '../obligations-filter';
import { CreditCard } from './credit-card';

const statusOptions = [
  { id: 'all', label: 'Todos' },
  { id: 'active', label: 'Activos' },
  { id: 'completed', label: 'Completados' },
  { id: 'liquidated', label: 'Liquidados' },
];

interface CreditsListProps {
  navigation: ReactNode;
  credits: readonly ObligationCredit[];
  installments: readonly ObligationInstallment[];
  today: string;
}

export const CreditsList = ({
  navigation,
  credits,
  installments,
  today,
}: CreditsListProps) => {
  const [status, setStatus] = useState('all');

  const hasActiveFilters = status !== 'all';

  const visibleCredits = credits.filter(
    (credit) => status === 'all' || credit.state === status,
  );

  const installmentsByCredit = new Map<string, ObligationInstallment[]>();

  for (const installment of installments) {
    const current = installmentsByCredit.get(installment.credit_id);

    if (current) {
      current.push(installment);
    } else {
      installmentsByCredit.set(installment.credit_id, [installment]);
    }
  }

  const resetFilters = () => {
    setStatus('all');
  };

  const resultCount =
    visibleCredits.length === credits.length
      ? `${credits.length} ${credits.length === 1 ? 'crédito' : 'créditos'}`
      : `${visibleCredits.length} de ${credits.length} créditos`;

  return (
    <section aria-labelledby="credits-list" className="flex min-w-0 flex-col">
      <div className="flex min-w-0 flex-col gap-3 border-b border-border pb-4 @min-[640px]:flex-row @min-[640px]:flex-wrap @min-[640px]:items-center @min-[640px]:justify-between">
        {navigation}

        {credits.length > 0 && (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <ObligationsFilter
              label="Estado"
              icon={IconFilter}
              value={status}
              options={statusOptions}
              onChange={setStatus}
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

      <Tabs.Panel id="credits" className="mt-0 min-w-0 p-0">
        <header className="flex flex-wrap items-center justify-between gap-2 py-4">
          <Typography type="h2" id="credits-list">
            Mis créditos
          </Typography>

          <span
            aria-live="polite"
            className="typography--body-xs text-muted tabular-nums"
          >
            {resultCount}
          </span>
        </header>

        {credits.length === 0 ? (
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
        ) : visibleCredits.length === 0 ? (
          <IllustratedEmptyState
            icon={IconSearch}
            title="No encontramos créditos"
            description="Prueba con otro estado para encontrar lo que buscas."
            className="py-8"
            action={
              <Button size="sm" variant="outline" onPress={resetFilters}>
                Limpiar filtros
              </Button>
            }
          />
        ) : (
          <ul className="grid min-w-0 gap-3 @min-[760px]:grid-cols-2">
            {visibleCredits.map((credit) => (
              <li key={credit.id} className="grid min-w-0">
                <CreditCard
                  credit={credit}
                  installments={installmentsByCredit.get(credit.id) ?? []}
                  today={today}
                />
              </li>
            ))}
          </ul>
        )}
      </Tabs.Panel>
    </section>
  );
};
