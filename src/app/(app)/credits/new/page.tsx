import { Typography } from '@heroui/react';
import { IconArrowLeft } from '@tabler/icons-react';
import type { Metadata } from 'next';
import Link from 'next/link';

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
        <Link
          href="/obligations?view=credits"
          className="typography--body-sm inline-flex min-h-10 items-center gap-2 rounded-lg font-medium text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-safe:transition-colors"
        >
          <IconArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
          Mis créditos
        </Link>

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
