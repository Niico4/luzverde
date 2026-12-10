'use client';

import { Button, Spinner, toast } from '@heroui/react';
import { IconCheck } from '@tabler/icons-react';
import Image from 'next/image';
import { useState, useTransition } from 'react';

import { linkOAuthAction, signInWithOAuthAction } from './oauth.actions';
import type { OAuthProvider } from './oauth.schema';

interface ProviderButtonsProps {
  providers: readonly OAuthProvider[];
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
      const action = isLinking ? linkOAuthAction : signInWithOAuthAction;

      const result = await action(provider);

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
    });
  };

  return (
    <section className="space-y-2" aria-label="Métodos de autenticación">
      {providers.map((provider) => {
        const { label, icon } = providerDetails[provider];

        const isLinked = linked?.includes(provider) ?? false;
        const isPending = pending && activeProvider === provider;

        return (
          <Button
            key={provider}
            fullWidth
            type="button"
            variant="outline"
            size="lg"
            isPending={isPending}
            isDisabled={isLinked || (pending && !isPending)}
            className="min-h-12 rounded-sm"
            onPress={() => handlePress(provider)}
          >
            {({ isPending }) => {
              if (isPending) {
                return (
                  <>
                    <Spinner size="sm" color="current" />
                    Conectando con {label}…
                  </>
                );
              }

              if (isLinked) {
                return (
                  <>
                    <IconCheck size={20} aria-hidden="true" />
                    {label} vinculado
                  </>
                );
              }

              return (
                <>
                  {icon}
                  {isLinking ? 'Vincular' : 'Continuar con'} {label}
                </>
              );
            }}
          </Button>
        );
      })}
    </section>
  );
};
