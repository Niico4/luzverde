'use client';

import { IconFilter, IconFilterOff } from '@tabler/icons-react';
import type { Route } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

import { ResultsUpdating } from '@/components/results-updating';
import {
  type IncomeFilters,
  incomeHref,
  incomeStates,
} from '@/modules/incomes/filters';

import { IncomeFilter } from './incomes-filter';
import { IncomeNavigation } from './incomes-navigation';

const stateOptions = incomeStates.map(({ key, label }) => ({
  id: key,
  label,
}));

export const IncomeToolbar = ({ state, type }: IncomeFilters) => {
  const router = useRouter();
  const [isUpdating, startUpdate] = useTransition();

  const hasFilters = state !== 'all';

  return (
    <div className="flex min-w-0 flex-col gap-3 @min-[800px]:flex-row @min-[800px]:flex-wrap @min-[800px]:items-center @min-[800px]:justify-between">
      <IncomeNavigation />

      <fieldset
        aria-label="Filtros de ingresos"
        className="flex min-w-0 flex-wrap items-center gap-2"
      >
        <IncomeFilter
          label="Estado"
          value={state}
          icon={IconFilter}
          options={stateOptions}
          onChange={(value) => {
            const nextState = incomeStates.find((item) => item.key === value);

            if (nextState && nextState.key !== state) {
              startUpdate(() =>
                router.push(incomeHref(nextState.key, type) as Route, {
                  scroll: false,
                }),
              );
            }
          }}
        />
        <ResultsUpdating pending={isUpdating} />

        {hasFilters && (
          <Link
            href={incomeHref('all', type) as Route}
            scroll={false}
            className="button button--ghost button--md min-h-10 shrink-0"
          >
            <IconFilterOff size={16} aria-hidden="true" />
            Limpiar
          </Link>
        )}
      </fieldset>
    </div>
  );
};
