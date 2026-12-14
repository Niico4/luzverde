'use client';

import { Tabs } from '@heroui/react';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';

const views = [
  {
    key: 'todo',
    label: 'Todo',
    href: '/obligations',
  },
  {
    key: 'creditos',
    label: 'Créditos',
    href: '/obligations?view=creditos',
  },
  {
    key: 'cuentas',
    label: 'Cuentas',
    href: '/obligations?view=cuentas',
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

  return (
    <Tabs
      variant="primary"
      selectedKey={activeView}
      keyboardActivation="manual"
      onSelectionChange={(key) => {
        const view = views.find((item) => item.key === key);

        if (view && view.key !== activeView) {
          router.push(view.href, { scroll: false });
        }
      }}
      className="w-full min-w-0 gap-0"
    >
      {children}
    </Tabs>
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
          {label}

          <Tabs.Indicator className="rounded-full bg-accent-soft shadow-none" />
        </Tabs.Tab>
      ))}
    </Tabs.List>
  );
};
