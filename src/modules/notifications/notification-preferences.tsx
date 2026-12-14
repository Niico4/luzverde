'use client';

import { Spinner, Switch, toast } from '@heroui/react';
import { IconMail } from '@tabler/icons-react';
import { unstable_rethrow } from 'next/navigation';
import { useId, useState, useTransition } from 'react';

import { updateNotificationPreferencesAction } from './actions';

interface NotificationPreferencesFormProps {
  emailEnabled: boolean;
}

export const NotificationPreferences = ({
  emailEnabled,
}: NotificationPreferencesFormProps) => {
  const descriptionId = useId();

  const [email, setEmail] = useState(emailEnabled);
  const [pending, startTransition] = useTransition();

  const handleChange = (selected: boolean) => {
    if (pending || selected === email) return;

    const previous = email;

    setEmail(selected);

    startTransition(async () => {
      try {
        const result = await updateNotificationPreferencesAction({
          emailEnabled: selected,
        });

        if (result.status === 'error') {
          setEmail(previous);

          toast.danger('No pudimos guardar tu preferencia', {
            description: result.message,
          });

          return;
        }

        if (result.status !== 'success') {
          throw new Error('Unexpected notification preferences result');
        }

        toast.success(result.message);
      } catch (error) {
        unstable_rethrow(error);

        setEmail(previous);

        toast.danger('No pudimos confirmar el cambio', {
          description: 'Actualiza la página para verificar tu preferencia.',
        });
      }
    });
  };

  return (
    <div className="min-w-0" aria-busy={pending}>
      <Switch
        size="md"
        isSelected={email}
        isDisabled={pending}
        onChange={handleChange}
        aria-label="Recordatorios por correo"
        aria-describedby={descriptionId}
        className="w-full min-w-0"
      >
        <Switch.Content className="flex w-full min-w-0 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-secondary text-muted">
            {pending ? (
              <Spinner size="sm" color="current" aria-hidden="true" />
            ) : (
              <IconMail size={22} strokeWidth={1.75} aria-hidden="true" />
            )}
          </span>

          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="typography--body font-medium text-foreground">
              Recordatorios por correo
            </span>

            <span id={descriptionId} className="typography--body-sm text-muted">
              Recibe avisos sobre tus próximos vencimientos.
            </span>
          </span>

          <Switch.Control className="shrink-0">
            <Switch.Thumb />
          </Switch.Control>
        </Switch.Content>
      </Switch>

      <span className="sr-only" role="status">
        {pending ? 'Guardando preferencia…' : ''}
      </span>
    </div>
  );
};
