'use client';

import { Button, Spinner, toast } from '@heroui/react';
import { IconCheck, IconChecks } from '@tabler/icons-react';
import { unstable_rethrow } from 'next/navigation';
import { useTransition } from 'react';

import type { ActionState } from '@/lib/action-state';

import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from './actions';

interface NotificationReadButtonProps {
  all?: boolean;
  disabled?: boolean;
  action: () => Promise<ActionState>;
}

const NotificationReadButton = ({
  all = false,
  disabled = false,
  action,
}: NotificationReadButtonProps) => {
  const [pending, startTransition] = useTransition();

  const Icon = all ? IconChecks : IconCheck;

  const label = all ? 'Marcar todas como leídas' : 'Marcar como leída';

  const errorTitle = all
    ? 'No pudimos marcar las notificaciones como leídas'
    : 'No pudimos marcar la notificación como leída';

  const handlePress = () => {
    if (pending || disabled) return;

    startTransition(async () => {
      try {
        const result = await action();

        if (result.status === 'error') {
          toast.danger(errorTitle, {
            description: result.message,
          });

          return;
        }

        if (result.status !== 'success') {
          throw new Error('Unexpected notification action result');
        }

        if (all) {
          toast.success(
            result.message ?? 'Todas las notificaciones quedaron como leídas.',
          );
        }
      } catch (error) {
        unstable_rethrow(error);

        toast.danger('No pudimos confirmar el cambio', {
          description: 'Actualiza la página para verificar las notificaciones.',
        });
      }
    });
  };

  return (
    <Button
      type="button"
      size="sm"
      variant={all ? 'outline' : 'ghost'}
      isPending={pending}
      isDisabled={disabled}
      aria-label={label}
      onPress={handlePress}
    >
      {pending ? (
        <Spinner size="sm" color="current" aria-hidden="true" />
      ) : (
        <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
      )}

      {pending ? 'Marcando…' : all ? 'Marcar todas' : 'Marcar como leída'}
    </Button>
  );
};

interface MarkAllReadButtonProps {
  disabled?: boolean;
}

export const MarkAllReadButton = ({ disabled }: MarkAllReadButtonProps) => {
  return (
    <NotificationReadButton
      all
      disabled={disabled}
      action={markAllNotificationsReadAction}
    />
  );
};

interface MarkReadButtonProps {
  id: string;
}

export const MarkReadButton = ({ id }: MarkReadButtonProps) => {
  return (
    <NotificationReadButton action={() => markNotificationReadAction(id)} />
  );
};
