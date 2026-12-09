'use client';

import { Button, ErrorMessage, Typography } from '@heroui/react';
import { IconCheck, IconChecks } from '@tabler/icons-react';
import { useState, useTransition } from 'react';

import type { ActionState } from '@/lib/action-state';
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from '@/modules/notifications/actions';

export function MarkAllReadButton() {
  const [state, setState] = useState<ActionState>({ status: 'idle' });
  const [pending, startTransition] = useTransition();

  const handlePress = () => {
    setState({ status: 'idle' });

    startTransition(async () => {
      try {
        setState(await markAllNotificationsReadAction());
      } catch {
        setState({
          status: 'error',
          message: 'No pudimos marcar las notificaciones como leídas.',
        });
      }
    });
  };

  return (
    <div className="space-y-1">
      <Button
        size="sm"
        variant="outline"
        isPending={pending}
        onPress={handlePress}
        aria-label="Marcar todas las notificaciones como leídas"
      >
        <IconChecks size={18} strokeWidth={1.75} aria-hidden="true" />

        {pending ? 'Marcando…' : 'Marcar todas'}
      </Button>

      {state.status === 'error' && (
        <ErrorMessage role="alert">{state.message}</ErrorMessage>
      )}
    </div>
  );
}

export function MarkReadButton({ id }: { id: string }) {
  const [state, setState] = useState<ActionState>({ status: 'idle' });
  const [pending, startTransition] = useTransition();

  const handlePress = () => {
    setState({ status: 'idle' });

    startTransition(async () => {
      try {
        setState(await markNotificationReadAction(id));
      } catch {
        setState({
          status: 'error',
          message: 'No pudimos marcar la notificación como leída.',
        });
      }
    });
  };

  return (
    <div className="space-y-1">
      <Button
        size="sm"
        variant="ghost"
        isPending={pending}
        onPress={handlePress}
      >
        <IconCheck size={16} strokeWidth={1.75} aria-hidden="true" />

        {pending ? 'Marcando…' : 'Marcar como leída'}
      </Button>

      {state.status === 'error' && (
        <ErrorMessage role="alert">{state.message}</ErrorMessage>
      )}
    </div>
  );
}

export function UnreadNotificationsSummary({ count }: { count: number }) {
  return (
    <Typography type="body-sm" color="muted" role="status">
      {count === 0
        ? 'Estás al día con tus notificaciones.'
        : count === 1
          ? 'Tienes 1 notificación sin leer.'
          : `Tienes ${count} notificaciones sin leer.`}
    </Typography>
  );
}
