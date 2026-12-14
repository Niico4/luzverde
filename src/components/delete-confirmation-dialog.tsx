import {
  AlertDialog,
  Button,
  Checkbox,
  Label,
  Spinner,
  Typography,
} from '@heroui/react';
import { IconTrash } from '@tabler/icons-react';
import { unstable_rethrow } from 'next/navigation';
import { type ReactNode, useId, useState, useTransition } from 'react';

import type { ActionState } from '@/lib/action-state';

interface DeleteConfirmationDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  confirmationLabel?: string;
  deleteAction: () => Promise<ActionState>;
}

export const DeleteConfirmationDialog = ({
  isOpen,
  onOpenChange,
  title,
  description,
  confirmLabel,
  confirmationLabel,
  deleteAction,
}: DeleteConfirmationDialogProps) => {
  const descriptionId = useId();

  const [confirmed, setConfirmed] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const requiresConfirmation = Boolean(confirmationLabel);

  const canDelete =
    !isPending && !completed && (!requiresConfirmation || confirmed);

  const handleOpenChange = (open: boolean) => {
    if (isPending) return;

    setError(null);
    setConfirmed(false);

    onOpenChange(open);
  };

  const handleDelete = () => {
    if (!canDelete) return;

    setError(null);

    startTransition(async () => {
      try {
        const result = await deleteAction();

        if (result.status === 'error') {
          setError(result.message ?? 'No pudimos eliminar el registro.');

          return;
        }

        if (result.status === 'success') {
          setCompleted(true);
          onOpenChange(false);

          return;
        }

        throw new Error('Unexpected delete action result');
      } catch (error) {
        unstable_rethrow(error);

        setError(
          'No pudimos confirmar la eliminación. Verifica el estado del registro antes de volver a intentarlo.',
        );
      }
    });
  };

  return (
    <AlertDialog.Backdrop
      isOpen={isOpen}
      onOpenChange={handleOpenChange}
      isDismissable={false}
      isKeyboardDismissDisabled={isPending}
    >
      <AlertDialog.Container placement="auto" size="sm">
        <AlertDialog.Dialog aria-describedby={descriptionId}>
          <AlertDialog.Header>
            <AlertDialog.Icon status="danger">
              <IconTrash size={24} strokeWidth={1.75} aria-hidden="true" />
            </AlertDialog.Icon>

            <AlertDialog.Heading>{title}</AlertDialog.Heading>
          </AlertDialog.Header>

          <AlertDialog.Body className="space-y-4">
            <Typography
              id={descriptionId}
              type="body-sm"
              color="muted"
              className="wrap-break-word"
            >
              {description}
            </Typography>

            {confirmationLabel && (
              <Checkbox
                isSelected={confirmed}
                onChange={setConfirmed}
                isDisabled={isPending || completed}
                variant="secondary"
              >
                <Checkbox.Content className="items-start gap-2">
                  <Checkbox.Control className="mt-0.5 shrink-0">
                    <Checkbox.Indicator />
                  </Checkbox.Control>

                  <Label className="typography--body-sm font-normal">
                    {confirmationLabel}
                  </Label>
                </Checkbox.Content>
              </Checkbox>
            )}

            {error && (
              <p role="alert" className="typography--body-sm text-red-600">
                {error}
              </p>
            )}
          </AlertDialog.Body>

          <AlertDialog.Footer>
            <Button
              type="button"
              variant="outline"
              isDisabled={isPending}
              onPress={() => handleOpenChange(false)}
              autoFocus
            >
              Cancelar
            </Button>

            <Button
              type="button"
              variant="danger"
              isPending={isPending}
              isDisabled={!canDelete}
              onPress={handleDelete}
            >
              {isPending ? (
                <Spinner size="sm" color="current" aria-hidden="true" />
              ) : (
                <IconTrash size={18} strokeWidth={1.75} aria-hidden="true" />
              )}

              {isPending ? 'Eliminando…' : confirmLabel}
            </Button>
          </AlertDialog.Footer>
        </AlertDialog.Dialog>
      </AlertDialog.Container>
    </AlertDialog.Backdrop>
  );
};
