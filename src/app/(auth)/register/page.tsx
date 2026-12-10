import type { Metadata } from 'next';

import { ProviderButtons } from '@/modules/auth/oauth/provider-buttons';
import { enabledProviders } from '@/modules/auth/oauth/providers';

import { RegisterForm } from './register-form';

export const metadata: Metadata = {
  title: 'Crear cuenta',
};

export default function RegisterPage() {
  const providers = enabledProviders();

  return (
    <RegisterForm
      providers={
        providers.length > 0 ? (
          <ProviderButtons providers={providers} />
        ) : undefined
      }
    />
  );
}
