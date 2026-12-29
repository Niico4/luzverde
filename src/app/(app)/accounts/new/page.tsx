import { Typography } from '@heroui/react';
import type { Metadata } from 'next';

import { BackLink } from '@/components/back-link';
import { requireUser } from '@/modules/auth/session';
import { getCategoryOptions } from '@/modules/categories/queries';
import { SimpleAccountForm } from '@/modules/obligations/simple-accounts/components/form/simple-account-form';

export const metadata: Metadata = {
  title: 'Nueva cuenta',
};

export default async function NewAccountPage() {
  await requireUser();

  const categories = await getCategoryOptions('SIMPLE_ACCOUNT');

  return (
    <div className="flex min-w-0 flex-col gap-5 pb-6">
      <header className="space-y-4">
        <BackLink href="/obligations?view=accounts">Mis cuentas</BackLink>

        <div className="space-y-1.5">
          <Typography type="h1">Nueva cuenta</Typography>

          <Typography type="body-sm" color="muted">
            Registra dinero que debes pagar o recibir y define su fecha de
            vencimiento.
          </Typography>
        </div>
      </header>

      <SimpleAccountForm categories={categories} />
    </div>
  );
}
