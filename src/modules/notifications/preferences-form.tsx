'use client';

import {
  Button,
  Description,
  ErrorMessage,
  Switch,
  Typography,
} from '@heroui/react';
import { useState, useTransition } from 'react';

import type { ActionState } from '@/lib/action-state';
import { updateNotificationPreferencesAction } from '@/modules/notifications/actions';

interface NotificationPreferencesFormProps {
  emailEnabled: boolean;
}

export function NotificationPreferencesForm({
  emailEnabled,
}: NotificationPreferencesFormProps) {
  const [email, setEmail] = useState(emailEnabled);
  const [state, setState] = useState<ActionState>({ status: 'idle' });
  const [pending, startTransition] = useTransition();

  const hasChanges = email !== emailEnabled;

  const handleSave = () => {
    if (!hasChanges || pending) return;

    setState({ status: 'idle' });

    startTransition(async () => {
      try {
        const result = await updateNotificationPreferencesAction({
          emailEnabled: email,
        });

        setState(result);
      } catch {
        setState({
          status: 'error',
          message: 'No pudimos guardar tus preferencias.',
        });
      }
    });
  };

  return (
    <form
      className="space-y-4"
      aria-busy={pending}
      onSubmit={(event) => {
        event.preventDefault();
        handleSave();
      }}
    >
      <fieldset className="divide-border min-w-0 divide-y">
        <legend className="sr-only">Preferencia de correo</legend>

        <Switch
          className="flex w-full flex-col items-stretch gap-1 pt-4"
          isSelected={email}
          isDisabled={pending}
          onChange={(selected) => {
            setEmail(selected);
            setState({ status: 'idle' });
          }}
        >
          <Switch.Content className="flex w-full items-center justify-between gap-4">
            <span className="typography typography--body-sm font-medium">
              Correo electrónico
            </span>

            <Switch.Control className="shrink-0">
              <Switch.Thumb />
            </Switch.Control>
          </Switch.Content>

          <Description className="typography typography--body-xs">
            Recibe recordatorios de vencimientos por correo.
          </Description>
        </Switch>
      </fieldset>

      {state.status === 'error' && (
        <ErrorMessage role="alert">{state.message}</ErrorMessage>
      )}

      {state.status === 'success' && (
        <Typography type="body-sm" className="text-accent" role="status">
          {state.message}
        </Typography>
      )}

      <Button
        type="submit"
        variant="primary"
        isPending={pending}
        isDisabled={!hasChanges}
      >
        {pending ? 'Guardando…' : 'Guardar preferencias'}
      </Button>
    </form>
  );
}
