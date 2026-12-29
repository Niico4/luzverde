'use client';

import { Button, Dropdown, Label, Separator } from '@heroui/react';
import {
  IconDots,
  IconLoader2,
  IconPencil,
  IconTrash,
} from '@tabler/icons-react';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { type ReactNode, useState, useTransition } from 'react';

import type { ActionState } from '@/lib/action-state';

import {
  DeleteConfirmationDialog,
  type DeleteConflictRecovery,
} from './delete-confirmation-dialog';

export type { DeleteConflictRecovery } from './delete-confirmation-dialog';

interface DetailHeaderActionsProps {
  editHref?: string;
  editLabel?: string;
  deleteConfirmation?: {
    title: string;
    description: ReactNode;
    confirmLabel: string;
    confirmationLabel?: string;
  };
  deleteAction?: () => Promise<
    ActionState & { reason?: 'conflict' | 'uncertain' }
  >;
  deleteRecovery?: DeleteConflictRecovery;
}

export const DetailHeaderActions = ({
  editHref,
  editLabel = 'Editar',
  deleteConfirmation,
  deleteAction,
  deleteRecovery,
}: DetailHeaderActionsProps) => {
  const router = useRouter();
  const [isNavigating, startNavigation] = useTransition();

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const canDelete = Boolean(deleteConfirmation && deleteAction);

  if (!editHref && !canDelete) return null;

  return (
    <>
      <Dropdown>
        <Button
          type="button"
          variant="outline"
          size="md"
          isIconOnly
          aria-label="Más acciones"
          className="shrink-0"
        >
          {isNavigating ? (
            <IconLoader2
              size={22}
              strokeWidth={1.75}
              className="text-muted motion-safe:animate-spin"
              aria-hidden="true"
            />
          ) : (
            <IconDots size={22} strokeWidth={1.75} aria-hidden="true" />
          )}
          {isNavigating && (
            <span className="sr-only" role="status">
              Abriendo edición…
            </span>
          )}
        </Button>

        <Dropdown.Popover placement="bottom end">
          <Dropdown.Menu
            aria-label="Acciones del compromiso"
            onAction={(key) => {
              if (key === 'edit' && editHref) {
                startNavigation(() => router.push(editHref as Route));
              }

              if (key === 'delete' && canDelete) {
                setIsDeleteOpen(true);
              }
            }}
          >
            {editHref && (
              <Dropdown.Item id="edit" textValue={editLabel}>
                <IconPencil size={18} strokeWidth={1.75} aria-hidden="true" />

                <Label>{editLabel}</Label>
              </Dropdown.Item>
            )}

            {editHref && canDelete && <Separator />}

            {canDelete && (
              <Dropdown.Item
                id="delete"
                textValue={deleteConfirmation?.confirmLabel}
                variant="danger"
              >
                <IconTrash
                  size={18}
                  strokeWidth={1.75}
                  className="text-danger"
                  aria-hidden="true"
                />

                <Label>{deleteConfirmation?.confirmLabel}</Label>
              </Dropdown.Item>
            )}
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown>

      {deleteConfirmation && deleteAction && (
        <DeleteConfirmationDialog
          isOpen={isDeleteOpen}
          onOpenChange={setIsDeleteOpen}
          title={deleteConfirmation.title}
          description={deleteConfirmation.description}
          confirmLabel={deleteConfirmation.confirmLabel}
          confirmationLabel={deleteConfirmation.confirmationLabel}
          deleteAction={deleteAction}
          recovery={deleteRecovery}
        />
      )}
    </>
  );
};
