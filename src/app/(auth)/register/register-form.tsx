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
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { LegalLinks } from '@/components/legal-links';
import { cn } from '@/lib/cn';
import type { OAuthProvider } from '@/modules/auth/oauth/oauth.schema';
import { ProviderButtons } from '@/modules/auth/oauth/provider-buttons';
import type { Acceptance } from '@/modules/legal/acceptance';
import { ConsentForm } from '@/modules/legal/consent-form';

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
  providers: readonly OAuthProvider[];
}

export const RegisterForm = ({ providers }: RegisterFormProps) => {
  const [legal, setLegal] = useState<Acceptance | null>(null);
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(
    null,
  );

  const router = useRouter();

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
    const request = registerAction(values, legal)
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

  if (!legal) {
    return <ConsentForm onAccept={setLegal} />;
  }

  return (
    <>
      <div className={cn('space-y-7', confirmationEmail && 'hidden')}>
        <header className="space-y-2">
          <h1 className="typography--h1 font-semibold">Crea tu cuenta</h1>

          <p className="typography--body text-muted">
            Organiza tus pagos, cobros e ingresos en un solo lugar.
          </p>
        </header>

        <Form
          className="flex w-full flex-col gap-5"
          validationBehavior="aria"
          onSubmit={handleSubmit(onSubmit)}
        >
          <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              fullWidth
              name="firstName"
              isInvalid={Boolean(errors.firstName)}
              isRequired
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
              <Label>Apellido</Label>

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

          <div className="flex w-full flex-col gap-4">
            <PasswordField
              label="Contraseña"
              registration={register('password')}
              autoComplete="new-password"
              placeholder="Crea una contraseña"
              description="Mínimo 8 caracteres, una letra y un número."
              error={errors.password?.message}
              isRequired
            />

            <PasswordField
              label="Confirmar contraseña"
              registration={register('confirmPassword')}
              autoComplete="new-password"
              placeholder="Repite tu contraseña"
              error={errors.confirmPassword?.message}
              isRequired
            />
          </div>

          <Button
            fullWidth
            type="submit"
            variant="primary"
            size="lg"
            isPending={isSubmitting}
            className="mt-1 rounded-xl"
          >
            {({ isPending }) => (
              <>
                {isPending && <Spinner size="sm" color="current" />}

                {isPending ? 'Creando cuenta…' : 'Crear cuenta'}
              </>
            )}
          </Button>
        </Form>

        {providers.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <Separator className="flex-1" />

              <span className="typography--body-xs shrink-0 text-muted">
                o continúa con
              </span>

              <Separator className="flex-1" />
            </div>

            <ProviderButtons providers={providers} registration={legal} />
          </div>
        )}

        <p className="typography--body-sm text-center text-muted">
          ¿Ya tienes una cuenta?{' '}
          <Link
            href="/login"
            className="font-semibold text-accent hover:underline"
          >
            Inicia sesión
          </Link>
        </p>

        <footer className="border-t border-border pt-4">
          <LegalLinks compact />
        </footer>
      </div>

      {confirmationEmail && (
        <EmailConfirmation
          email={confirmationEmail}
          title="Revisa tu correo"
          description="Si tu cuenta necesita confirmación, recibirás las instrucciones para activarla."
          onEditEmail={() => setConfirmationEmail(null)}
          onResend={resendConfirmationAction}
        />
      )}
    </>
  );
};
