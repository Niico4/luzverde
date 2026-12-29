import type { Metadata } from 'next';

import { BackLink } from '@/components/back-link';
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
      <BackLink href="/incomes" className="min-h-11">
        Volver a ingresos
      </BackLink>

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
