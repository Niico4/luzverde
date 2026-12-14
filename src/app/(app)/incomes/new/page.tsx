import { IconArrowLeft } from '@tabler/icons-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { getCategoryOptions } from '@/app/(app)/settings/categories/queries';
import { requireUser } from '@/modules/auth/session';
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
          className="text-ink-soft inline-flex min-h-11 items-center gap-1 text-sm font-medium"
        >
          <IconArrowLeft size={17} /> Volver
        </Link>
      </div>
      <div className="mt-4 mb-6">
        <h1 className="text-[26px] font-bold tracking-[-0.02em]">
          Nuevo ingreso
        </h1>
        <p className="text-ink-soft mt-1 text-sm">
          Registra un ingreso único o crea una serie recurrente.
        </p>
      </div>
      <IncomeForm categories={categories} />
    </div>
  );
}
