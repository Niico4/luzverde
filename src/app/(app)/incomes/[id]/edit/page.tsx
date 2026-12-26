import { IconArrowLeft } from '@tabler/icons-react';
import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { requireUser } from '@/modules/auth/session';
import { getCategoryOptions } from '@/modules/categories/queries';
import { getIncomeDetail } from '@/modules/finance/queries';
import { IncomeForm } from '@/modules/incomes/components/income-form';

export const metadata: Metadata = {
  title: 'Editar ingreso',
};

export default async function EditIncomePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();

  const { id } = await params;
  const income = await getIncomeDetail(id);

  if (!income) notFound();

  const categories = await getCategoryOptions('INCOME', income.category_id);
  const detailHref = `/incomes/${id}` as const;

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 pb-8">
      <header className="space-y-4">
        <Link
          href={detailHref}
          className="inline-flex min-h-11 items-center gap-2 text-muted transition-colors hover:text-foreground"
        >
          <IconArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />

          <span className="typography--body-sm font-medium">
            Volver al ingreso
          </span>
        </Link>

        <div className="space-y-1.5">
          <h1 className="typography--h1">Editar ingreso</h1>

          <p className="typography--body-sm text-muted">
            Actualiza la información, el importe o la fecha de este ingreso.
          </p>
        </div>
      </header>

      <IncomeForm
        categories={categories}
        income={income}
        cancelHref={`/incomes/${income.id}` as Route}
      />
    </main>
  );
}
