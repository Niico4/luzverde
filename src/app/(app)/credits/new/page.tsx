import { Typography } from '@heroui/react';
import type { Metadata } from 'next';

import { BackLink } from '@/components/back-link';
import { requireUser } from '@/modules/auth/session';
import { getCategoryOptions } from '@/modules/categories/queries';
import { CreditForm } from '@/modules/obligations/credits/components/form/credit-form';

export const metadata: Metadata = {
  title: 'Nuevo crédito',
};

export default async function NewCreditPage() {
  await requireUser();

  const categories = await getCategoryOptions('CREDIT');

  return (
    <div className="flex min-w-0 flex-col gap-5 pb-6">
      <header className="space-y-4">
        <BackLink href="/obligations?view=credits">Mis créditos</BackLink>

        <div className="space-y-1.5">
          <Typography type="h1">Nuevo crédito</Typography>

          <Typography type="body-sm" color="muted">
            Organiza tus cuotas y anticipa tus próximos pagos.
          </Typography>
        </div>
      </header>

      <CreditForm categories={categories} />
    </div>
  );
}
