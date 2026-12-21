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
  IconArrowLeft,
  IconClock,
  IconMail,
  IconMailCheck,
  IconRefresh,
} from '@tabler/icons-react';
import Link from 'next/link';
import { type ReactNode, useEffect, useState, useTransition } from 'react';

import type { ActionState } from '@/lib/action-state';

import { AUTH_INPUT_GROUP_CLASS_NAME } from '../auth.constants';

interface EmailConfirmationProps {
  email: string;
  title: string;
  description: ReactNode;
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
    <div className="space-y-7">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
        <IconMailCheck size={28} stroke={1.5} aria-hidden="true" />
      </div>

      <header className="space-y-2">
        <h1 className="typography--h1 font-semibold">{title}</h1>

        <p className="typography--body text-muted">{description}</p>
      </header>

      <div className="space-y-2">
        <TextField fullWidth name="confirmationEmail" isReadOnly>
          <Label>Correo electrónico</Label>

          <InputGroup
            fullWidth
            variant="primary"
            className={AUTH_INPUT_GROUP_CLASS_NAME}
          >
            <InputGroup.Prefix>
              <IconMail size={18} stroke={1.5} aria-hidden="true" />
            </InputGroup.Prefix>

            <InputGroup.Input
              type="email"
              value={email}
              readOnly
              className="text-base"
            />
          </InputGroup>
        </TextField>

        <div className="flex justify-end">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-accent"
            isDisabled={isResending}
            onPress={onEditEmail}
          >
            Cambiar correo
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        <Button
          fullWidth
          type="button"
          variant="outline"
          size="lg"
          isPending={isResending}
          isDisabled={secondsLeft > 0 || isResending}
          className="rounded-xl"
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
                    Solicitar otro correo en {resendTime}
                  </span>
                </>
              );
            }

            return (
              <>
                <IconRefresh size={18} stroke={1.5} aria-hidden="true" />
                Solicitar otro correo
              </>
            );
          }}
        </Button>

        <Link
          href="/login"
          className="typography--body-sm flex items-center justify-center gap-2 font-medium text-accent hover:underline"
        >
          <IconArrowLeft size={16} stroke={1.5} aria-hidden="true" />
          Volver a iniciar sesión
        </Link>
      </div>

      <p className="typography--body-xs text-center text-muted">
        ¿No encuentras el correo? Revisa también tu carpeta de spam.
      </p>
    </div>
  );
};
