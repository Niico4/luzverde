'use client';

import {
  Button,
  FieldError,
  Form,
  InputGroup,
  Label,
  Separator,
  Spinner,
  TextField,
  toast,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { IconMail } from '@tabler/icons-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';

import { LegalLinks } from '@/components/legal-links';

import { AUTH_INPUT_GROUP_CLASS_NAME } from '../auth.constants';
import { PasswordField } from '../components/password-field';
import { loginAction } from './login.action';
import { type LoginInput, loginSchema } from './login.schema';

interface LoginFormProps {
  providers?: ReactNode;
}

export const LoginForm = ({ providers }: LoginFormProps) => {
  const router = useRouter();

  const {
    register,
    handleSubmit,
    formState: { errors, isReady, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (values: LoginInput) => {
    const request = loginAction(values)
      .catch(() => {
        throw new Error(
          'No pudimos completar la solicitud. Inténtalo nuevamente.',
        );
      })
      .then((result) => {
        if (result.status !== 'success') {
          throw new Error(result.message ?? 'No pudimos iniciar sesión.');
        }

        return result;
      });

    toast.promise(request, {
      loading: 'Iniciando sesión…',
      success: '¡Qué bueno tenerte de vuelta!',
      error: (error) => error.message,
    });

    const result = await request.catch(() => null);

    if (!result) return;

    router.replace('/dashboard');
  };

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="typography--h1 font-semibold">Hola de nuevo</h1>

        <p className="typography--body text-muted">
          Inicia sesión para continuar organizando tus compromisos.
        </p>
      </header>

      <Form
        className="flex w-full flex-col gap-4"
        method="post"
        validationBehavior="aria"
        onSubmit={handleSubmit(onSubmit)}
      >
        <TextField
          fullWidth
          name="email"
          isRequired
          isInvalid={Boolean(errors.email)}
        >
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

        <div className="flex w-full flex-col gap-2">
          <PasswordField
            isRequired
            label="Contraseña"
            registration={register('password')}
            autoComplete="current-password"
            placeholder="Tu contraseña"
            error={errors.password?.message}
          />

          <Link
            href="/forgot-password"
            className="typography--body-sm self-end font-medium text-accent hover:underline"
          >
            ¿Olvidaste tu contraseña?
          </Link>
        </div>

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

              {isPending ? 'Iniciando sesión…' : 'Iniciar sesión'}
            </>
          )}
        </Button>
      </Form>

      {providers && (
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <Separator className="flex-1" />

            <span className="typography--body-xs shrink-0 text-muted">
              o continúa con
            </span>

            <Separator className="flex-1" />
          </div>

          {providers}
        </div>
      )}

      <p className="typography--body-sm text-center text-muted">
        ¿No tienes una cuenta?{' '}
        <Link
          href="/register"
          className="font-semibold text-accent hover:underline"
        >
          Crear cuenta
        </Link>
      </p>

      <footer className="border-t border-border pt-4">
        <LegalLinks compact />
      </footer>
    </div>
  );
};
