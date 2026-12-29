import { Typography } from '@heroui/react';
import { IconLock } from '@tabler/icons-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { BackLink } from '@/components/back-link';
import { IllustratedEmptyState } from '@/components/illustrated-empty-state';
import { requireUser } from '@/modules/auth/session';
import { SimpleAccountForm } from '@/modules/obligations/simple-accounts/components/form/simple-account-form';
import { getAccountEditMode } from '@/modules/obligations/simple-accounts/edit-mode';
import { getAccountForEdit } from '@/modules/obligations/simple-accounts/queries';

export const metadata: Metadata = {
  title: 'Editar cuenta',
};

interface EditAccountPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function EditAccountPage({
  params,
}: EditAccountPageProps) {
  await requireUser();

  const { id } = await params;
  const detail = await getAccountForEdit(id);

  if (!detail) notFound();

  const { account, hasPayments, hasReschedules, categoryOptions } = detail;

  const receivable = account.type === 'ACCOUNT_RECEIVABLE';

  const editMode = getAccountEditMode(account, hasPayments, hasReschedules);
  const canEdit = editMode === 'full' || editMode === 'metadata';
  const metadataOnly = editMode === 'metadata';
  const blockedReason =
    editMode === 'closed'
      ? 'Esta cuenta está cerrada. Sus datos se conservan como parte de tu historial financiero.'
      : `Esta cuenta ya tiene ${receivable ? 'cobros' : 'pagos'} registrados. Para conservar tu historial financiero, no es posible modificarla.`;

  return (
    <div className="flex min-w-0 flex-col gap-5 pb-6">
      <header className="space-y-4">
        <BackLink href={`/accounts/${id}`}>Volver a la cuenta</BackLink>

        <div className="space-y-1.5">
          <Typography type="h1">Editar cuenta</Typography>

          <Typography type="body-sm" color="muted">
            {metadataOnly
              ? 'Puedes cambiar el nombre, la contraparte, la descripción y la categoría. El tipo, el importe y las fechas se conservan.'
              : `Actualiza la información y las condiciones de tu cuenta ${receivable ? 'por cobrar' : 'por pagar'}.`}
          </Typography>
        </div>
      </header>

      {canEdit ? (
        <SimpleAccountForm
          categories={categoryOptions}
          account={account}
          metadataOnly={metadataOnly}
        />
      ) : (
        <section className="rounded-2xl border border-border bg-surface p-6 sm:p-10">
          <IllustratedEmptyState
            icon={IconLock}
            title="Esta cuenta no se puede editar"
            description={blockedReason}
            action={
              <Link href={`/accounts/${id}`} className="button button--primary">
                Volver a la cuenta
              </Link>
            }
          />
        </section>
      )}
    </div>
  );
}
