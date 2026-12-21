import { Typography } from '@heroui/react';
import { IconArrowLeft, IconLock } from '@tabler/icons-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { IllustratedEmptyState } from '@/components/illustrated-empty-state';
import { requireUser } from '@/modules/auth/session';
import { CreditForm } from '@/modules/obligations/credits/components/form/credit-form';
import { getCreditDetail } from '@/modules/obligations/credits/queries';

export const metadata: Metadata = {
  title: 'Editar crédito',
};

interface EditCreditPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditCreditPage({ params }: EditCreditPageProps) {
  await requireUser();

  const { id } = await params;
  const detail = await getCreditDetail(id);

  if (!detail) notFound();

  const { credit, installments, payments, categoryOptions } = detail;

  const hasPayments =
    payments.length > 0 ||
    installments.some(({ state }) => state === 'paid' || state === 'paid_late');

  const isActive = credit.state === 'active';
  const canEdit = isActive && !hasPayments;

  return (
    <div className="flex min-w-0 flex-col gap-5 pb-6">
      <header className="space-y-4">
        <Link
          href={`/credits/${id}`}
          className="typography--body-sm inline-flex min-h-10 items-center gap-2 rounded-lg font-medium text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-safe:transition-colors"
        >
          <IconArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
          Volver al crédito
        </Link>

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
