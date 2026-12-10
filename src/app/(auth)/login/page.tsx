import type { Metadata } from 'next';

import { ProviderButtons } from '@/modules/auth/oauth/provider-buttons';
import { enabledProviders } from '@/modules/auth/oauth/providers';

import { LoginForm } from './login-form';

export const metadata: Metadata = {
  title: 'Iniciar sesión',
};

export default function LoginPage() {
  const providers = enabledProviders();

  return (
    <LoginForm
      providers={
        providers.length > 0 ? (
          <ProviderButtons providers={providers} />
        ) : undefined
      }
    />
  );
}
