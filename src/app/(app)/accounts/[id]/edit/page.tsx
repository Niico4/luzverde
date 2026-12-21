import { Typography } from '@heroui/react';
import { IconArrowLeft, IconLock } from '@tabler/icons-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { IllustratedEmptyState } from '@/components/illustrated-empty-state';
import { money } from '@/lib/money';
import { requireUser } from '@/modules/auth/session';
import { SimpleAccountForm } from '@/modules/obligations/simple-accounts/components/form/simple-account-form';
import { getAccountDetail } from '@/modules/obligations/simple-accounts/queries';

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
  const detail = await getAccountDetail(id);

  if (!detail) notFound();

  const { account, payments, reschedules, categoryOptions } = detail;

  const receivable = account.type === 'ACCOUNT_RECEIVABLE';

  const isOpen =
    account.state !== 'paid' && money(account.remaining_balance).gt(0);

  const hasPayments = payments.length > 0;
  const hasReschedules = reschedules.length > 0;

  const canEdit = isOpen && !hasPayments && !hasReschedules;

  const blockedReason = !isOpen
    ? 'Esta cuenta está cerrada. Sus datos se conservan como parte de tu historial financiero.'
    : hasPayments
      ? `Esta cuenta ya tiene ${receivable ? 'cobros' : 'pagos'} registrados. Para conservar tu historial financiero, no es posible modificar sus condiciones originales.`
      : 'Esta cuenta ya tiene reprogramaciones registradas. Si necesitas cambiar su vencimiento, utiliza la opción Reprogramar.';

  return (
    <div className="flex min-w-0 flex-col gap-5 pb-6">
      <header className="space-y-4">
        <Link
          href={`/accounts/${id}`}
          className="typography--body-sm inline-flex min-h-10 items-center gap-2 rounded-lg font-medium text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-safe:transition-colors"
        >
          <IconArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
          Volver a la cuenta
        </Link>

        <div className="space-y-1.5">
          <Typography type="h1">Editar cuenta</Typography>

          <Typography type="body-sm" color="muted">
            Actualiza la información y las condiciones de tu cuenta{' '}
            {receivable ? 'por cobrar' : 'por pagar'}.
          </Typography>
        </div>
      </header>

      {canEdit ? (
        <SimpleAccountForm categories={categoryOptions} account={account} />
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
