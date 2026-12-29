import { Typography } from '@heroui/react';
import { IconLock } from '@tabler/icons-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { BackLink } from '@/components/back-link';
import { IllustratedEmptyState } from '@/components/illustrated-empty-state';
import { requireUser } from '@/modules/auth/session';
import { CreditForm } from '@/modules/obligations/credits/components/form/credit-form';
import { getCreditForEdit } from '@/modules/obligations/credits/queries';

export const metadata: Metadata = {
  title: 'Editar crédito',
};

interface EditCreditPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditCreditPage({ params }: EditCreditPageProps) {
  await requireUser();

  const { id } = await params;
  const editData = await getCreditForEdit(id);

  if (!editData) notFound();

  const { credit, categoryOptions, canEdit } = editData;

  const isActive = credit.state === 'active';

  return (
    <div className="flex min-w-0 flex-col gap-5 pb-6">
      <header className="space-y-4">
        <BackLink href={`/credits/${id}`}>Volver al crédito</BackLink>

        <div className="space-y-1.5">
          <Typography type="h1">Editar crédito</Typography>

          <Typography type="body-sm" color="muted">
            Actualiza la información y las condiciones de tu crédito.
          </Typography>
        </div>
      </header>

      {canEdit ? (
        <CreditForm categories={categoryOptions} credit={credit} />
      ) : (
        <section className="rounded-2xl border border-border bg-surface p-6 sm:p-10">
          <IllustratedEmptyState
            icon={IconLock}
            title="Este crédito no se puede editar"
            description={
              !isActive
                ? 'El crédito ya no está activo. Sus datos se conservan como parte de tu historial financiero.'
                : 'Ya tienes pagos registrados. Para conservar tu historial financiero, no es posible modificar las condiciones del crédito.'
            }
            action={
              <Link href={`/credits/${id}`} className="button button--primary">
                Volver al crédito
              </Link>
            }
          />
        </section>
      )}
    </div>
  );
}
