'use client';

import { Button, Form, Spinner, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';

import { PasswordField } from '../components/password-field';
import { resetPasswordAction } from './reset-password.action';
import {
  type ResetPasswordInput,
  type ResetPasswordOutput,
  resetPasswordSchema,
} from './reset-password.schema';

export const ResetPasswordForm = () => {
  const router = useRouter();

  const {
    register,
    handleSubmit,
    formState: { errors, isReady, isSubmitting },
  } = useForm<ResetPasswordInput, unknown, ResetPasswordOutput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: ResetPasswordOutput) => {
    const request = resetPasswordAction(values)
      .catch(() => {
        throw new Error(
          'No pudimos completar la solicitud. Inténtalo nuevamente.',
        );
      })
      .then((result) => {
        if (result.status !== 'success') {
          throw new Error(
            result.message ?? 'No pudimos actualizar tu contraseña.',
          );
        }

        return result;
      });

    toast.promise(request, {
      loading: 'Actualizando tu contraseña…',
      success: 'Tu contraseña se actualizó correctamente.',
      error: (error) => error.message,
    });

    const result = await request.catch(() => null);

    if (!result) return;

    router.replace('/dashboard');
  };

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="typography--h1 font-semibold">
          Crea una nueva contraseña
        </h1>

        <p className="typography--body text-muted">
          Elige una contraseña segura para volver a acceder a tu cuenta.
        </p>
      </header>

      <Form
        className="flex w-full flex-col gap-4"
        validationBehavior="aria"
        onSubmit={handleSubmit(onSubmit)}
      >
        <PasswordField
          isRequired
          label="Nueva contraseña"
          registration={register('password')}
          autoComplete="new-password"
          placeholder="Crea una contraseña"
          description="Mínimo 8 caracteres, una letra y un número."
          error={errors.password?.message}
        />

        <PasswordField
          isRequired
          label="Confirmar contraseña"
          registration={register('confirmPassword')}
          autoComplete="new-password"
          placeholder="Repite tu contraseña"
          error={errors.confirmPassword?.message}
        />

        <Button
          fullWidth
          type="submit"
          variant="primary"
          size="lg"
          isDisabled={!isReady}
          isPending={isSubmitting}
          className="mt-2 rounded-xl"
        >
          {({ isPending }) => (
            <>
              {isPending && <Spinner size="sm" color="current" />}

              {isPending ? 'Guardando…' : 'Guardar contraseña'}
            </>
          )}
        </Button>
      </Form>
    </div>
  );
};
