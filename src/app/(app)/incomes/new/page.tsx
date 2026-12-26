import { IconArrowLeft } from '@tabler/icons-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { requireUser } from '@/modules/auth/session';
import { getCategoryOptions } from '@/modules/categories/queries';
import { IncomeForm } from '@/modules/incomes/components/income-form';

export const metadata: Metadata = {
  title: 'Nuevo ingreso',
};

export default async function NewIncomePage() {
  await requireUser();

  const categories = await getCategoryOptions('INCOME');

  return (
    <main className="mx-auto w-full max-w-3xl pb-8">
      <Link
        href="/incomes"
        className="typography--body-sm inline-flex min-h-11 items-center gap-2 font-medium text-muted transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <IconArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
        Volver a ingresos
      </Link>

      <header className="mt-5 mb-7 space-y-1.5">
        <h1 className="typography--h1 text-foreground">Nuevo ingreso</h1>

        <p className="typography--body-sm text-muted">
          Organiza el dinero que esperas recibir.
        </p>
      </header>

      <IncomeForm categories={categories} />
    </main>
  );
}
