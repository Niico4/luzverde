'use client';

import {
  Button,
  FieldError,
  Form,
  InputGroup,
  Label,
  Spinner,
  TextField,
  toast,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { IconArrowLeft, IconMail } from '@tabler/icons-react';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { cn } from '@/lib/cn';

import { AUTH_INPUT_GROUP_CLASS_NAME } from '../auth.constants';
import { EmailConfirmation } from '../components/email-confirmation';
import { forgotPasswordAction } from './forgot-password.action';
import {
  type ForgotPasswordInput,
  type ForgotPasswordOutput,
  forgotPasswordSchema,
} from './forgot-password.schema';

export const ForgotPasswordForm = () => {
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(
    null,
  );

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput, unknown, ForgotPasswordOutput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: '',
    },
  });

  const onSubmit = async (values: ForgotPasswordOutput) => {
    const request = forgotPasswordAction(values)
      .catch(() => {
        throw new Error(
          'No pudimos completar la solicitud. Inténtalo nuevamente.',
        );
      })
      .then((result) => {
        if (result.status !== 'success') {
          throw new Error(
            result.message ?? 'No pudimos procesar la solicitud.',
          );
        }

        return result;
      });

    toast.promise(request, {
      loading: 'Procesando solicitud…',
      success: 'Solicitud procesada. Revisa tu correo.',
      error: (error) => error.message,
    });

    const result = await request.catch(() => null);

    if (!result) return;

    setConfirmationEmail(values.email);
  };

  return (
    <>
      <div className={cn('space-y-6', confirmationEmail && 'hidden')}>
        <header className="space-y-1">
          <h1 className="typography--h1 font-semibold">Recupera tu acceso.</h1>

          <p className="typography--body text-muted">
            Ingresa tu correo para restablecer tu contraseña.
          </p>
        </header>

        <Form
          className="flex w-full flex-col gap-4"
          validationBehavior="aria"
          onSubmit={handleSubmit(onSubmit)}
        >
          <TextField fullWidth name="email" isInvalid={Boolean(errors.email)}>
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
                inputMode="email"
                autoComplete="email"
                placeholder="tu@correo.com"
                className="text-base"
                {...register('email')}
              />
            </InputGroup>

            <FieldError>{errors.email?.message}</FieldError>
          </TextField>

          <Button
            fullWidth
            type="submit"
            variant="primary"
            size="lg"
            isPending={isSubmitting}
            className="rounded-sm"
          >
            {({ isPending }) => (
              <>
                {isPending && <Spinner size="sm" color="current" />}

                {isPending ? 'Enviando…' : 'Enviar enlace'}
              </>
            )}
          </Button>
        </Form>

        <div className="flex justify-center">
          <Link
            href="/login"
            className="typography--body-sm text-accent inline-flex items-center gap-2 font-medium hover:underline"
          >
            <IconArrowLeft size={16} stroke={1.5} aria-hidden="true" />
            Volver a iniciar sesión
          </Link>
        </div>
      </div>

      {confirmationEmail && (
        <EmailConfirmation
          email={confirmationEmail}
          title="Revisa tu correo."
          description="Si tienes una cuenta asociada, recibirás un enlace para restablecer tu contraseña."
          onEditEmail={() => setConfirmationEmail(null)}
          onResend={(email) => forgotPasswordAction({ email })}
        />
      )}
    </>
  );
};
