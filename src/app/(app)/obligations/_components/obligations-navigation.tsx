'use client';

import { Tabs } from '@heroui/react';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { type ReactNode, useState, useTransition } from 'react';

import { PendingTabContext, PendingTabLabel } from '@/components/pending-tabs';
import {
  obligationsHref,
  switchObligationsView,
} from '@/modules/obligations/list-filters';

const views = [
  {
    key: 'all',
    label: 'Todo',
    href: '/obligations',
  },
  {
    key: 'credits',
    label: 'Créditos',
    href: '/obligations?view=credits',
  },
  {
    key: 'accounts',
    label: 'Cuentas',
    href: '/obligations?view=accounts',
  },
] as const;

export type ObligationsView = (typeof views)[number]['key'];

interface ObligationsTabsProps {
  activeView: ObligationsView;
  children: ReactNode;
}

export const ObligationsTabs = ({
  activeView,
  children,
}: ObligationsTabsProps) => {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pendingView, setPendingView] = useState<string | null>(null);

  return (
    <PendingTabContext.Provider value={isPending ? pendingView : null}>
      <Tabs
        variant="primary"
        selectedKey={activeView}
        keyboardActivation="manual"
        onSelectionChange={(key) => {
          const view = views.find((item) => item.key === key);

          if (view && view.key !== activeView) {
            setPendingView(view.key);
            startTransition(() =>
              router.push(
                obligationsHref(switchObligationsView(view.key)) as Route,
                { scroll: false },
              ),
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

export const ObligationsNavigation = () => {
  return (
    <Tabs.List
      aria-label="Vistas de obligaciones"
      className="grid w-full min-w-0 shrink-0 grid-cols-3 gap-1 rounded-full bg-background p-1 @min-[480px]:flex @min-[480px]:w-max"
    >
      {views.map(({ key, label }) => (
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
