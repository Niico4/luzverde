'use client';

import { Tabs } from '@heroui/react';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { type ReactNode, useState, useTransition } from 'react';

import { PendingTabContext, PendingTabLabel } from '@/components/pending-tabs';
import {
  type IncomeStateFilter,
  type IncomeTypeFilter,
  incomeHref,
  incomeTypes,
} from '@/modules/incomes/filters';

interface IncomeTabsProps {
  activeType: IncomeTypeFilter;
  state: IncomeStateFilter;
  children: ReactNode;
}

export const IncomeTabs = ({
  activeType,
  state,
  children,
}: IncomeTabsProps) => {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pendingType, setPendingType] = useState<string | null>(null);

  return (
    <PendingTabContext.Provider value={isPending ? pendingType : null}>
      <Tabs
        variant="primary"
        selectedKey={activeType}
        keyboardActivation="manual"
        onSelectionChange={(key) => {
          const type = incomeTypes.find((item) => item.key === key);

          if (type && type.key !== activeType) {
            setPendingType(type.key);
            startTransition(() =>
              router.push(incomeHref(state, type.key) as Route, {
                scroll: false,
              }),
            );
          }
        }}
        className="w-full min-w-0 gap-0"
      >
        {children}
      </Tabs>
    </PendingTabContext.Provider>
  );
};

export const IncomeNavigation = () => {
  return (
    <Tabs.List
      aria-label="Tipos de ingreso"
      className="grid w-full min-w-0 shrink-0 grid-cols-3 gap-1 rounded-full bg-background p-1 @min-[480px]:flex @min-[480px]:w-max"
    >
      {incomeTypes.map(({ key, label }) => (
        <Tabs.Tab
          key={key}
          id={key}
          className="typography--body-sm h-9 w-full min-w-0 rounded-full px-3 font-medium whitespace-nowrap @min-[480px]:w-auto @min-[480px]:shrink-0 @min-[480px]:px-4"
        >
          <PendingTabLabel id={key}>{label}</PendingTabLabel>

          <Tabs.Indicator className="rounded-full bg-accent-soft shadow-none" />
        </Tabs.Tab>
      ))}
    </Tabs.List>
  );
};
