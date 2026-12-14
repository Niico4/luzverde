import { IconArrowLeft } from '@tabler/icons-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { requireUser } from '@/modules/auth/session';
import { getCategoryOptions } from '@/modules/categories/queries';
import { IncomeForm } from '@/modules/incomes/components/income-form';

export const metadata: Metadata = { title: 'Nuevo ingreso' };

export default async function NewIncomePage() {
  await requireUser();
  const categories = await getCategoryOptions('INCOME');

  return (
    <div className="pb-6">
      <div className="pt-2">
        <Link
          href="/incomes"
          className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-ink-soft"
        >
          <IconArrowLeft size={17} /> Volver
        </Link>
      </div>
      <div className="mt-4 mb-6">
        <h1 className="text-[26px] font-bold tracking-[-0.02em]">
          Nuevo ingreso
        </h1>
        <p className="mt-1 text-sm text-ink-soft">
          Registra un ingreso único o crea una serie recurrente.
        </p>
      </div>
      <IncomeForm categories={categories} />
    </div>
  );
}
