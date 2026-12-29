import { Typography } from '@heroui/react';
import type { Metadata } from 'next';

import { BackLink } from '@/components/back-link';
import { requireUser } from '@/modules/auth/session';
import { getAllCategories } from '@/modules/categories/queries';

import { CategoryManager } from './_components/category-manager';

export const metadata: Metadata = {
  title: 'Categorías',
};

export default async function CategoriesPage() {
  await requireUser();

  const categories = await getAllCategories();

  return (
    <div className="@container flex min-w-0 flex-col gap-6 pb-6">
      <header className="min-w-0 space-y-4">
        <BackLink href="/settings">Ajustes</BackLink>

        <div className="space-y-1">
          <Typography type="h1">Categorías</Typography>

          <p className="typography--body-sm text-muted">
            Organiza tus créditos, cuentas e ingresos a tu manera.
          </p>
        </div>
      </header>

      <CategoryManager categories={categories} />
    </div>
  );
}
