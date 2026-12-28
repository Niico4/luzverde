import { Chip, Typography } from '@heroui/react';
import {
  IconAlertCircle,
  IconArrowDownLeft,
  IconArrowLeft,
  IconArrowUpRight,
  IconCircleCheck,
  IconClock,
  IconRepeat,
} from '@tabler/icons-react';
import type { Route } from 'next';
import Link from 'next/link';

import { DetailHeaderActions } from '@/components/detail-header-action';
import { deleteAccountAction } from '@/modules/obligations/simple-accounts/actions';
import type { AccountDetail } from '@/modules/obligations/simple-accounts/queries';

interface AccountDetailHeaderProps {
  back: string;
  account: AccountDetail['account'];
  canEdit: boolean;
  canDelete: boolean;
}

export const AccountDetailHeader = ({
  back,
  account,
  canEdit,
  canDelete,
}: AccountDetailHeaderProps) => {
  const receivable = account.type === 'ACCOUNT_RECEIVABLE';
  const isPaid = account.state === 'paid';
  const isOverdue = account.state === 'overdue';
  const isRescheduled = account.state === 'rescheduled';

  const DirectionIcon = receivable ? IconArrowDownLeft : IconArrowUpRight;

  const StatusIcon = isPaid
    ? IconCircleCheck
    : isOverdue
      ? IconAlertCircle
      : isRescheduled
        ? IconRepeat
        : IconClock;

  const statusLabel = isPaid
    ? receivable
      ? 'Cobrada'
      : 'Pagada'
    : isOverdue
      ? 'Vencida'
      : isRescheduled
        ? 'Reprogramada'
        : 'Pendiente';

  const statusColor = isPaid ? 'success' : isOverdue ? 'danger' : 'default';

  return (
    <header className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={back as Route}
          className="typography--body-sm inline-flex min-h-10 items-center gap-2 rounded-lg font-medium text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-safe:transition-colors"
        >
          <IconArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
          Mis cuentas
        </Link>

        <DetailHeaderActions
          key={`${account.id}:${account.edit_revision}`}
          editHref={canEdit ? `/accounts/${account.id}/edit` : undefined}
          editLabel="Editar cuenta"
          deleteConfirmation={
            canDelete
              ? {
                  title: '¿Eliminar esta cuenta?',
                  description: (
                    <>
                      Se eliminará{' '}
                      <strong className="font-medium text-foreground">
                        {account.title}
                      </strong>{' '}
                      de tus compromisos financieros. Esta acción no se puede
                      deshacer.
                    </>
                  ),
                  confirmLabel: 'Eliminar cuenta',
                }
              : undefined
          }
          deleteAction={
            canDelete
              ? deleteAccountAction.bind(null, {
                  id: account.id,
                  expectedRevision: account.edit_revision,
                })
              : undefined
          }
          deleteRecovery={
            canDelete
              ? { currentHref: `/accounts/${account.id}` as Route }
              : undefined
          }
        />
      </div>

      <div className="flex min-w-0 items-start gap-3 @min-[640px]:items-center @min-[640px]:gap-4">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-border bg-surface text-accent @min-[640px]:size-14">
          <DirectionIcon size={26} strokeWidth={1.75} aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Typography type="h1" className="wrap-break-word text-foreground">
              {account.title}
            </Typography>

            <Chip
              color={statusColor}
              variant="soft"
              size="sm"
              className="min-h-6 shrink-0 gap-1 px-2.5"
            >
              <StatusIcon size={13} strokeWidth={1.75} aria-hidden="true" />

              <Chip.Label className="font-medium">{statusLabel}</Chip.Label>
            </Chip>
          </div>

          <Typography type="body-sm" color="muted" className="wrap-break-word">
            {receivable ? 'Cuenta por cobrar' : 'Cuenta por pagar'}
            {' · '}
            {account.counterparty_name || 'Sin contraparte'}
            {' · '}
            {account.category?.name ?? 'Sin categoría'}
          </Typography>
        </div>
      </div>
    </header>
  );
};
