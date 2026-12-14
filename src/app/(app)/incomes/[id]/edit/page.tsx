import { IconArrowLeft } from '@tabler/icons-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { getCategoryOptions } from '@/app/(app)/settings/categories/queries';
import { requireUser } from '@/modules/auth/session';
import { getIncomeDetail } from '@/modules/finance/queries';
import { IncomeForm } from '@/modules/incomes/components/income-form';

export const metadata: Metadata = { title: 'Editar ingreso' };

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
          Editar ingreso
        </h1>
        <p className="text-ink-soft mt-1 text-sm">
          Ajusta el monto, la fecha o la recurrencia de este ingreso.
        </p>
      </div>
      <IncomeForm categories={categories} income={income} />
    </div>
  );
}
