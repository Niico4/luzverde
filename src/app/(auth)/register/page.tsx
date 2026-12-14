import type { Metadata } from 'next';

import { enabledProviders } from '@/modules/auth/oauth/providers';

import { RegisterForm } from './register-form';

export const metadata: Metadata = {
  title: 'Crear cuenta',
};

export default function RegisterPage() {
  const providers = enabledProviders();

  return <RegisterForm providers={providers} />;
}
