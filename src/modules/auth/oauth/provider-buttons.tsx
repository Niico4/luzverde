'use client';

import { Button, Spinner, toast } from '@heroui/react';
import { IconCircleCheck } from '@tabler/icons-react';
import Image from 'next/image';
import { unstable_rethrow } from 'next/navigation';
import { useState, useTransition } from 'react';

import type { Acceptance } from '@/modules/legal/acceptance';

import { linkOAuthAction, signInWithOAuthAction } from './oauth.actions';
import type { OAuthProvider } from './oauth.schema';
import { startGoogleRegistration } from './registration.action';

interface ProviderButtonsProps {
  providers: readonly OAuthProvider[];
  registration?: Acceptance;
  linked?: readonly string[];
}

const providerDetails = {
  google: {
    label: 'Google',
    icon: <Image src="/icons/google.png" width={20} height={20} alt="" />,
  },
};

export const ProviderButtons = ({
  providers,
  registration,
  linked,
}: ProviderButtonsProps) => {
  const [pending, startTransition] = useTransition();

  const [activeProvider, setActiveProvider] = useState<OAuthProvider | null>(
    null,
  );

  const isLinking = linked !== undefined;

  if (!providers.length) return null;

  const handlePress = (provider: OAuthProvider) => {
    if (pending || linked?.includes(provider)) return;

    setActiveProvider(provider);

    startTransition(async () => {
      try {
        const action = isLinking ? linkOAuthAction : signInWithOAuthAction;

        const result = registration
          ? await startGoogleRegistration(registration)
          : await action(provider);

        if (result.status === 'error') {
          toast.danger(
            isLinking
              ? 'No pudimos vincular tu cuenta'
              : 'No pudimos iniciar sesión',
            {
              description: result.message,
            },
          );
        }
      } catch (error) {
        unstable_rethrow(error);

        toast.danger('No pudimos completar la conexión', {
          description: 'Inténtalo nuevamente.',
        });
      } finally {
        setActiveProvider(null);
      }
    });
  };

  return (
    <section
      className="min-w-0 space-y-2"
      aria-label="Métodos de autenticación"
    >
      {providers.map((provider) => {
        const { label, icon } = providerDetails[provider];

        const isLinked = linked?.includes(provider) ?? false;
        const isPending = pending && activeProvider === provider;

        // Métodos de acceso desde el perfil.
        if (isLinking) {
          return (
            <div
              key={provider}
              className="flex min-w-0 flex-wrap items-center gap-3"
            >
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-secondary">
                {icon}
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <p className="typography--body font-medium">{label}</p>

                <p className="typography--body-sm text-muted">
                  Inicia sesión con tu cuenta de {label}.
                </p>
              </div>

              {isLinked ? (
                <span className="typography--body-xs inline-flex shrink-0 items-center gap-1.5 font-medium text-accent">
                  <IconCircleCheck
                    size={16}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  Vinculado
                </span>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  isPending={isPending}
                  isDisabled={pending}
                  onPress={() => handlePress(provider)}
                  className="min-h-10 shrink-0"
                >
                  {isPending && (
                    <Spinner size="sm" color="current" aria-hidden="true" />
                  )}

                  {isPending ? 'Vinculando…' : 'Vincular'}
                </Button>
              )}
            </div>
          );
        }

        // Login y Register.
        return (
          <Button
            key={provider}
            fullWidth
            type="button"
            variant="outline"
            size="lg"
            isPending={isPending}
            isDisabled={pending && !isPending}
            className="min-h-12 rounded-xl"
            onPress={() => handlePress(provider)}
          >
            {({ isPending }) => {
              if (isPending) {
                return (
                  <>
                    <Spinner size="sm" color="current" aria-hidden="true" />
                    Conectando con {label}…
                  </>
                );
              }

              return (
                <>
                  {icon}
                  {registration ? 'Registrarme con' : 'Iniciar sesión con'}{' '}
                  {label}
                </>
              );
            }}
          </Button>
        );
      })}
    </section>
  );
};
