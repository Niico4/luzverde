'use client';

import { Button, ErrorMessage } from '@heroui/react';
import {
  IconBrandApple,
  IconBrandGoogle,
  IconCheck,
} from '@tabler/icons-react';
import { useState, useTransition } from 'react';

import { linkOAuthAction, signInWithOAuthAction } from './actions';
import type { oauthProviderSchema } from './schema';

type Provider = (typeof oauthProviderSchema.options)[number];

interface ProviderButtonsProps {
  providers: readonly Provider[];
  linked?: readonly string[];
}

const providerDetails = {
  google: {
    label: 'Google',
    Icon: IconBrandGoogle,
  },
  apple: {
    label: 'Apple',
    Icon: IconBrandApple,
  },
};

export function ProviderButtons({ providers, linked }: ProviderButtonsProps) {
  const [pending, startTransition] = useTransition();
  const [activeProvider, setActiveProvider] = useState<Provider | null>(null);

  const [message, setMessage] = useState('');

  const isLinking = linked !== undefined;

  if (!providers.length) return null;

  const handlePress = (provider: Provider) => {
    setMessage('');
    setActiveProvider(provider);

    startTransition(async () => {
      const action = isLinking ? linkOAuthAction : signInWithOAuthAction;

      const result = await action(provider);

      if (result.status === 'error') {
        setMessage(result.message ?? 'No pudimos conectar con el proveedor.');
      }
    });
  };

  return (
    <section className="space-y-2" aria-label="Métodos de autenticación">
      {providers.map((provider) => {
        const { label, Icon } = providerDetails[provider];

        const isLinked = linked?.includes(provider) ?? false;
        const isPending = pending && activeProvider === provider;

        return (
          <Button
            key={provider}
            variant="outline"
            className="min-h-11 w-full"
            isPending={isPending}
            isDisabled={isLinked || (pending && !isPending)}
            onPress={() => handlePress(provider)}
          >
            {isLinked ? (
              <IconCheck size={18} aria-hidden="true" />
            ) : (
              <Icon size={18} aria-hidden="true" />
            )}

            {isPending
              ? 'Conectando…'
              : isLinked
                ? `${label} vinculado`
                : `${isLinking ? 'Vincular' : 'Continuar con'} ${label}`}
          </Button>
        );
      })}

      {message && <ErrorMessage role="alert">{message}</ErrorMessage>}
    </section>
  );
}
