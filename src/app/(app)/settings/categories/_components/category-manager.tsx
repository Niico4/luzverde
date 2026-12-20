'use client';

import { Tabs } from '@heroui/react';

import type {
  CategoryScope,
  CategoryWithHidden,
} from '@/modules/categories/schema';

import { CategoryPanel } from './category-panel';

const scopes = [
  {
    key: 'CREDIT',
    label: 'Créditos',
    description: 'Crea categorías para organizar tus créditos.',
  },
  {
    key: 'SIMPLE_ACCOUNT',
    label: 'Cuentas',
    description: 'Crea categorías para organizar tus cuentas.',
  },
  {
    key: 'INCOME',
    label: 'Ingresos',
    description: 'Crea categorías para organizar tus ingresos.',
  },
] as const satisfies readonly {
  key: CategoryScope;
  label: string;
  description: string;
}[];

interface CategoryManagerProps {
  categories: CategoryWithHidden[];
}

export const CategoryManager = ({ categories }: CategoryManagerProps) => {
  return (
    <Tabs
      variant="primary"
      defaultSelectedKey="CREDIT"
      keyboardActivation="manual"
      className="w-full min-w-0"
    >
      <Tabs.ListContainer className="w-full min-w-0 rounded-full bg-transparent @min-[480px]:w-fit">
        <Tabs.List
          aria-label="Tipos de categoría"
          className="grid w-full min-w-0 shrink-0 grid-cols-3 gap-1 rounded-full bg-background p-1 @min-[480px]:flex @min-[480px]:w-max"
        >
          {scopes.map(({ key, label }) => (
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
      </Tabs.ListContainer>

      {scopes.map(({ key, description }) => (
        <Tabs.Panel key={key} id={key} className="min-w-0 pt-5">
          <CategoryPanel
            scope={key}
            description={description}
            categories={categories.filter(
              (category) => category.entity_scope === key,
            )}
          />
        </Tabs.Panel>
      ))}
    </Tabs>
  );
};
