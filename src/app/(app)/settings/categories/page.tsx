import { Typography } from '@heroui/react';
import { IconArrowLeft } from '@tabler/icons-react';
import type { Metadata } from 'next';
import Link from 'next/link';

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
        <Link
          href="/settings"
          className="typography--body-sm inline-flex min-h-10 items-center gap-2 rounded-lg font-medium text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-safe:transition-colors"
        >
          <IconArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
          Ajustes
        </Link>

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
