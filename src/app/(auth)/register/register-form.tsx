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
import { type ReactNode, useState } from 'react';
import { useForm } from 'react-hook-form';

import { cn } from '@/lib/cn';

import { AUTH_INPUT_GROUP_CLASS_NAME } from '../auth.constants';
import { EmailConfirmation } from '../components/email-confirmation';
import { PasswordField } from '../components/password-field';
import { registerAction } from './register.action';
import {
  type RegisterInput,
  type RegisterOutput,
  registerSchema,
} from './register.schema';
import { resendConfirmationAction } from './resend-confirmation.action';

interface RegisterFormProps {
  providers?: ReactNode;
}

export const RegisterForm = ({ providers }: RegisterFormProps) => {
  const router = useRouter();

  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(
    null,
  );

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput, unknown, RegisterOutput>({
    resolver: zodResolver(registerSchema),
    shouldUnregister: false,
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: RegisterOutput) => {
    const request = registerAction(values)
      .catch(() => {
        throw new Error(
          'No pudimos completar la solicitud. Inténtalo nuevamente.',
        );
      })
      .then((result) => {
        if (result.status !== 'success' || !result.next) {
          throw new Error(
            result.message ?? 'No pudimos completar el registro.',
          );
        }

        return result.next;
      });

    toast.promise(request, {
      loading: 'Creando tu cuenta…',
      success: (next) =>
        next === 'dashboard'
          ? '¡Bienvenido a LuzVerde!'
          : 'Revisa tu correo para continuar.',
      error: (error) => error.message,
    });

    const next = await request.catch(() => null);

    if (!next) return;

    if (next === 'dashboard') {
      router.replace('/dashboard');
      return;
    }

    setConfirmationEmail(values.email);
  };

  return (
    <>
      <div className={cn('space-y-6', confirmationEmail && 'hidden')}>
        <header className="space-y-1">
          <h1 className="typography--h1 font-semibold">Empecemos por ti.</h1>

          <p className="typography--body text-muted">
            Crea tu cuenta y empieza a organizar tus compromisos.
          </p>
        </header>

        <Form
          className="flex w-full flex-col gap-4"
          validationBehavior="aria"
          onSubmit={handleSubmit(onSubmit)}
        >
          <div className="grid w-full grid-cols-1 gap-3 min-[380px]:grid-cols-2">
            <TextField
              fullWidth
              name="firstName"
              isInvalid={Boolean(errors.firstName)}
            >
              <Label>Nombre</Label>

              <InputGroup
                fullWidth
                variant="primary"
                className={AUTH_INPUT_GROUP_CLASS_NAME}
              >
                <InputGroup.Input
                  autoComplete="given-name"
                  placeholder="Tu nombre"
                  className="text-base"
                  {...register('firstName')}
                />
              </InputGroup>

              <FieldError>{errors.firstName?.message}</FieldError>
            </TextField>

            <TextField
              fullWidth
              name="lastName"
              isInvalid={Boolean(errors.lastName)}
            >
              <Label>
                Apellido{' '}
                <span className="typography--body-xs text-muted font-normal">
                  (opcional)
                </span>
              </Label>

              <InputGroup
                fullWidth
                variant="primary"
                className={AUTH_INPUT_GROUP_CLASS_NAME}
              >
                <InputGroup.Input
                  autoComplete="family-name"
                  placeholder="Tu apellido"
                  className="text-base"
                  {...register('lastName')}
                />
              </InputGroup>

              <FieldError>{errors.lastName?.message}</FieldError>
            </TextField>
          </div>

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

          <PasswordField
            label="Contraseña"
            registration={register('password')}
            autoComplete="new-password"
            placeholder="Crea una contraseña"
            description="Al menos 8 caracteres, una letra y un número."
            error={errors.password?.message}
          />

          <PasswordField
            label="Confirma tu contraseña"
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
            isPending={isSubmitting}
            className="rounded-sm"
          >
            {({ isPending }) => (
              <>
                {isPending && <Spinner size="sm" color="current" />}

                {isPending ? 'Creando cuenta…' : 'Crear cuenta'}
              </>
            )}
          </Button>
        </Form>

        {providers && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <Separator className="flex-1" />

              <span className="typography--body-xs text-muted shrink-0">
                o bien
              </span>

              <Separator className="flex-1" />
            </div>

            {providers}
          </div>
        )}

        <p className="typography--body-sm text-muted text-center">
          ¿Ya tienes cuenta?{' '}
          <Link
            href="/login"
            className="text-accent font-semibold hover:underline"
          >
            Inicia sesión
          </Link>
        </p>
      </div>

      {confirmationEmail && (
        <EmailConfirmation
          email={confirmationEmail}
          title="Un paso más y listo."
          description="Confirma tu correo electrónico para empezar a usar LuzVerde."
          onEditEmail={() => setConfirmationEmail(null)}
          onResend={resendConfirmationAction}
        />
      )}
    </>
  );
};
