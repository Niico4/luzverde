import {
  AlertDialog,
  Button,
  Checkbox,
  Label,
  Spinner,
  Typography,
} from '@heroui/react';
import { IconTrash } from '@tabler/icons-react';
import type { Route } from 'next';
import Link from 'next/link';
import { unstable_rethrow } from 'next/navigation';
import {
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
} from 'react';

import type { ActionState } from '@/lib/action-state';

export interface DeleteConflictRecovery {
  currentHref: Route;
  currentLabel?: string;
  reloadLabel?: string;
}

interface DeleteConfirmationDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  confirmationLabel?: string;
  deleteAction: () => Promise<
    ActionState & { reason?: 'conflict' | 'uncertain' }
  >;
  recovery?: DeleteConflictRecovery;
}

export const DeleteConfirmationDialog = ({
  isOpen,
  onOpenChange,
  title,
  description,
  confirmLabel,
  confirmationLabel,
  deleteAction,
  recovery,
}: DeleteConfirmationDialogProps) => {
  const descriptionId = useId();
  const reloadRef = useRef<HTMLButtonElement>(null);

  const [confirmed, setConfirmed] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recoveryReason, setRecoveryReason] = useState<
    'conflict' | 'uncertain' | null
  >(null);
  const [isPending, startTransition] = useTransition();

  const requiresConfirmation = Boolean(confirmationLabel);

  const canDelete =
    !isPending &&
    !completed &&
    !recoveryReason &&
    (!requiresConfirmation || confirmed);

  useEffect(() => {
    if (!recoveryReason || !isOpen) return;
    reloadRef.current?.focus();
  }, [recoveryReason, isOpen]);

  const handleOpenChange = (open: boolean) => {
    if (isPending) return;

    if (!open && recoveryReason) {
      onOpenChange(false);
      return;
    }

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
          const reason = 'reason' in result ? result.reason : undefined;

          if (recovery && (reason === 'conflict' || reason === 'uncertain')) {
            setConfirmed(false);
            setRecoveryReason(reason);
          }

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

        if (recovery) {
          setConfirmed(false);
          setRecoveryReason('uncertain');
        }

        setError(
          recovery
            ? 'No pudimos confirmar la eliminación. Consulta la versión vigente antes de volver a intentarlo.'
            : 'No pudimos confirmar la eliminación. Verifica el estado del registro antes de volver a intentarlo.',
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
                isDisabled={isPending || completed || Boolean(recoveryReason)}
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
              <p
                role="alert"
                className="typography--body-sm wrap-break-word text-red-600"
              >
                {error}
              </p>
            )}

            {recoveryReason && recovery && (
              <div className="space-y-3 rounded-xl border border-border bg-surface-secondary p-3">
                <Typography
                  type="body-xs"
                  color="muted"
                  className="wrap-break-word"
                >
                  {recoveryReason === 'conflict'
                    ? 'La confirmación que abriste ya no corresponde a la versión vigente. Si recargas, se descartará esta confirmación y deberás revisar y confirmar de nuevo la versión vigente.'
                    : 'No podemos saber si la eliminación se aplicó. Consulta la versión vigente; al recargar se descartará esta confirmación y podrás comprobar el estado actual antes de volver a intentarlo.'}
                </Typography>

                <div className="flex flex-col gap-2">
                  <Link
                    href={recovery.currentHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="button button--outline button--md w-full justify-center"
                  >
                    {recovery.currentLabel ??
                      'Consultar versión vigente (nueva pestaña)'}
                  </Link>

                  <Button
                    ref={reloadRef}
                    type="button"
                    variant="outline"
                    fullWidth
                    onPress={() => window.location.reload()}
                  >
                    {recovery.reloadLabel ??
                      'Descartar confirmación y recargar versión vigente'}
                  </Button>
                </div>
              </div>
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
