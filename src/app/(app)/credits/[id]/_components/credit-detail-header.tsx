import { Chip, Typography } from '@heroui/react';
import {
  IconArrowLeft,
  IconCircleCheck,
  IconCreditCard,
} from '@tabler/icons-react';
import type { Route } from 'next';
import Link from 'next/link';

import { DetailHeaderActions } from '@/components/detail-header-action';
import type { CreditWithCategory } from '@/modules/finance/types';
import { deleteCreditAction } from '@/modules/obligations/credits/actions';

interface CreditDetailHeaderProps {
  back: string;
  credit: CreditWithCategory;
  canEdit: boolean;
  canDelete: boolean;
}

export const CreditDetailHeader = ({
  back,
  credit,
  canEdit,
  canDelete,
}: CreditDetailHeaderProps) => {
  const isActive = credit.state === 'active';

  const statusLabel =
    credit.state === 'liquidated'
      ? 'Liquidado'
      : credit.state === 'completed'
        ? 'Completado'
        : 'Activo';

  return (
    <header className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={back as Route}
          className="typography--body-sm inline-flex min-h-10 items-center gap-2 rounded-lg font-medium text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-safe:transition-colors"
        >
          <IconArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
          Mis créditos
        </Link>

        <DetailHeaderActions
          key={`${credit.id}:${credit.edit_revision}`}
          editHref={canEdit ? `/credits/${credit.id}/edit` : undefined}
          editLabel="Editar crédito"
          deleteConfirmation={
            canDelete
              ? {
                  title: '¿Eliminar este crédito?',
                  description: (
                    <>
                      Se eliminará{' '}
                      <strong className="font-medium text-foreground">
                        {credit.title}
                      </strong>{' '}
                      junto con su plan de cuotas. Esta acción no se puede
                      deshacer.
                    </>
                  ),
                  confirmLabel: 'Eliminar crédito',
                }
              : undefined
          }
          deleteAction={
            canDelete
              ? deleteCreditAction.bind(null, {
                  id: credit.id,
                  expectedRevision: credit.edit_revision,
                })
              : undefined
          }
          deleteRecovery={
            canDelete
              ? { currentHref: `/credits/${credit.id}` as Route }
              : undefined
          }
        />
      </div>

      <div className="flex min-w-0 items-start gap-3 @min-[640px]:items-center @min-[640px]:gap-4">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-border bg-surface text-accent @min-[640px]:size-14">
          <IconCreditCard size={26} strokeWidth={1.75} aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Typography type="h1" className="wrap-break-word text-foreground">
              {credit.title}
            </Typography>

            <Chip
              color={isActive ? 'accent' : 'success'}
              variant="soft"
              size="sm"
              className="min-h-6 shrink-0 gap-1 px-2.5"
            >
              {!isActive && (
                <IconCircleCheck
                  size={13}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              )}

              <Chip.Label className="font-medium">{statusLabel}</Chip.Label>
            </Chip>
          </div>

          <p className="typography--body-sm wrap-break-word text-muted">
            {credit.creditor_name || 'Sin entidad'}
            {' · '}
            {credit.category?.name ?? 'Sin categoría'}
          </p>
        </div>
      </div>
    </header>
  );
};
