'use client';

import {
  Button,
  InputGroup,
  Label,
  Spinner,
  TextField,
  toast,
} from '@heroui/react';
import {
  IconClock,
  IconMail,
  IconMailCheck,
  IconRefresh,
} from '@tabler/icons-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';

import type { ActionState } from '@/lib/action-state';

import { AUTH_INPUT_GROUP_CLASS_NAME } from '../auth.constants';

interface EmailConfirmationProps {
  email: string;
  title: string;
  description: string;
  onEditEmail: () => void;
  onResend: (email: string) => Promise<ActionState>;
}

const RESEND_COOLDOWN_SECONDS = 60;

export const EmailConfirmation = ({
  email,
  title,
  description,
  onEditEmail,
  onResend,
}: EmailConfirmationProps) => {
  const router = useRouter();

  const [isResending, startResending] = useTransition();

  const [resendAvailableAt, setResendAvailableAt] = useState(
    () => Date.now() + RESEND_COOLDOWN_SECONDS * 1000,
  );

  const [secondsLeft, setSecondsLeft] = useState(RESEND_COOLDOWN_SECONDS);

  const startResendCooldown = () => {
    setSecondsLeft(RESEND_COOLDOWN_SECONDS);
    setResendAvailableAt(Date.now() + RESEND_COOLDOWN_SECONDS * 1000);
  };

  useEffect(() => {
    const interval = window.setInterval(() => {
      const remaining = Math.max(
        0,
        Math.ceil((resendAvailableAt - Date.now()) / 1000),
      );

      setSecondsLeft(remaining);

      if (remaining === 0) {
        window.clearInterval(interval);
      }
    }, 250);

    return () => window.clearInterval(interval);
  }, [resendAvailableAt]);

  const resendTime = `${Math.floor(secondsLeft / 60)
    .toString()
    .padStart(2, '0')}:${(secondsLeft % 60).toString().padStart(2, '0')}`;

  const handleResend = () => {
    if (isResending || secondsLeft > 0) return;

    startResending(async () => {
      const request = onResend(email)
        .catch(() => {
          throw new Error(
            'No pudimos completar la solicitud. Inténtalo nuevamente.',
          );
        })
        .then((result) => {
          if (result.status !== 'success') {
            throw new Error(
              result.message ?? 'No pudimos solicitar otro correo.',
            );
          }

          return result;
        });

      toast.promise(request, {
        loading: 'Solicitando otro correo…',
        success: 'Solicitud procesada. Revisa tu correo.',
        error: (error) => error.message,
      });

      const result = await request.catch(() => null);

      if (!result) return;

      startResendCooldown();
    });
  };

  return (
    <div className="space-y-6">
      <div className="bg-accent-soft text-accent flex size-14 items-center justify-center rounded-lg">
        <IconMailCheck size={28} stroke={1.5} aria-hidden="true" />
      </div>

      <header className="space-y-1">
        <h1 className="typography--h1 font-semibold">{title}</h1>

        <p className="typography--body text-muted">{description}</p>
      </header>

      <TextField fullWidth name="confirmationEmail" isReadOnly>
        <div className="flex items-center justify-between gap-2">
          <Label>Correo electrónico</Label>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-accent"
            isDisabled={isResending}
            onPress={onEditEmail}
          >
            Corregir
          </Button>
        </div>

        <InputGroup
          fullWidth
          variant="primary"
          className={AUTH_INPUT_GROUP_CLASS_NAME}
        >
          <InputGroup.Prefix>
            <IconMail size={18} stroke={1.5} aria-hidden="true" />
          </InputGroup.Prefix>

          <InputGroup.Input type="email" value={email} className="text-base" />
        </InputGroup>
      </TextField>

      <div className="space-y-3">
        <Button
          fullWidth
          type="button"
          variant="primary"
          size="lg"
          className="rounded-sm"
          onPress={() => router.replace('/login')}
        >
          Volver a iniciar sesión
        </Button>

        <Button
          fullWidth
          type="button"
          variant="outline"
          size="lg"
          isPending={isResending}
          isDisabled={secondsLeft > 0}
          className="rounded-sm"
          onPress={handleResend}
        >
          {({ isPending }) => {
            if (isPending) {
              return (
                <>
                  <Spinner size="sm" color="current" />
                  Solicitando correo…
                </>
              );
            }

            if (secondsLeft > 0) {
              return (
                <>
                  <IconClock size={18} stroke={1.5} aria-hidden="true" />

                  <span className="tabular-nums">
                    Reenviar correo en {resendTime}
                  </span>
                </>
              );
            }

            return (
              <>
                <IconRefresh size={18} stroke={1.5} aria-hidden="true" />
                Reenviar correo
              </>
            );
          }}
        </Button>
      </div>

      <p className="typography--body-xs text-muted text-center">
        ¿No encuentras el correo? Revisa también tu carpeta de correo no
        deseado.
      </p>
    </div>
  );
};
