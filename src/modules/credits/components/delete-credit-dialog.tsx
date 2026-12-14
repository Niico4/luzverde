'use client';

import { AlertDialog, Button, Spinner, Typography } from '@heroui/react';
import { IconTrash } from '@tabler/icons-react';
import { unstable_rethrow } from 'next/navigation';
import { useId, useState, useTransition } from 'react';

import { deleteCreditAction } from '../actions';

interface DeleteCreditDialogProps {
  id: string;
  name: string;
}

export const DeleteCreditDialog = ({ id, name }: DeleteCreditDialogProps) => {
  const descriptionId = useId();

  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleOpenChange = (open: boolean) => {
    if (isPending) return;

    setError(null);
    setIsOpen(open);
  };

  const handleDelete = () => {
    if (isPending) return;

    setError(null);

    startTransition(async () => {
      try {
        const result = await deleteCreditAction(id);

        if (result.status === 'error') {
          setError(result.message ?? 'No pudimos eliminar el crédito.');
        }
      } catch (error) {
        unstable_rethrow(error);

        setError(
          'No pudimos confirmar la eliminación. Verifica el estado del crédito antes de volver a intentarlo.',
        );
      }
    });
  };

  return (
    <AlertDialog isOpen={isOpen} onOpenChange={handleOpenChange}>
      <Button type="button" variant="danger-soft" size="md">
        <IconTrash size={18} strokeWidth={1.75} aria-hidden="true" />
        Eliminar
      </Button>

      <AlertDialog.Backdrop
        isDismissable={false}
        isKeyboardDismissDisabled={isPending}
      >
        <AlertDialog.Container placement="auto" size="sm">
          <AlertDialog.Dialog aria-describedby={descriptionId}>
            <AlertDialog.Header>
              <AlertDialog.Icon status="danger">
                <IconTrash size={24} strokeWidth={1.75} aria-hidden="true" />
              </AlertDialog.Icon>

              <AlertDialog.Heading>¿Eliminar este crédito?</AlertDialog.Heading>
            </AlertDialog.Header>

            <AlertDialog.Body>
              <Typography
                id={descriptionId}
                type="body-sm"
                color="muted"
                className="wrap-break-word"
              >
                Se eliminará{' '}
                <strong className="font-medium text-foreground">{name}</strong>{' '}
                junto con su plan de cuotas. Esta acción no se puede deshacer.
              </Typography>

              {error && (
                <p
                  role="alert"
                  className="typography--body-sm mt-3 text-red-600"
                >
                  {error}
                </p>
              )}
            </AlertDialog.Body>

            <AlertDialog.Footer>
              <Button
                type="button"
                slot="close"
                variant="outline"
                isDisabled={isPending}
                autoFocus
              >
                Cancelar
              </Button>

              <Button
                type="button"
                variant="danger"
                isPending={isPending}
                isDisabled={isPending}
                onPress={handleDelete}
              >
                {isPending ? (
                  <Spinner size="sm" color="current" aria-hidden="true" />
                ) : (
                  <IconTrash size={18} strokeWidth={1.75} aria-hidden="true" />
                )}

                {isPending ? 'Eliminando…' : 'Eliminar crédito'}
              </Button>
            </AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </AlertDialog>
  );
};
