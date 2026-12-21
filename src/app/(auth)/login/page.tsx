import { Alert } from '@heroui/react';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';

import { LOGOUT_NOTICE_COOKIE } from '@/modules/auth/logout-notice';
import { ProviderButtons } from '@/modules/auth/oauth/provider-buttons';
import { enabledProviders } from '@/modules/auth/oauth/providers';

import { LoginForm } from './login-form';

export const metadata: Metadata = {
  title: 'Iniciar sesión',
};

interface LoginPageProps {
  searchParams: Promise<{
    logout?: string | string[];
    error?: string | string[];
  }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { logout, error } = await searchParams;

  const providers = enabledProviders();
  const isLogoutUnconfirmed =
    logout === 'unconfirmed' ||
    (await cookies()).get(LOGOUT_NOTICE_COOKIE)?.value === '1';

  return (
    <div className="w-full space-y-4">
      {error === 'callback' && (
        <p role="alert" className="rounded-xl border border-border p-4">
          No pudimos completar la autenticación. Vuelve a iniciar sesión.
        </p>
      )}
      {isLogoutUnconfirmed && (
        <Alert
          status="warning"
          role="alert"
          className="rounded-xl border border-border bg-surface"
        >
          <Alert.Indicator />

          <Alert.Content>
            <Alert.Title className="typography--body-sm font-semibold text-foreground">
              Cierre de sesión no confirmado
            </Alert.Title>

            <Alert.Description className="typography--body-xs text-muted">
              No pudimos confirmar que tu sesión anterior se haya invalidado en
              el servidor. Es posible que siga activa.
            </Alert.Description>
          </Alert.Content>
        </Alert>
      )}

      <LoginForm
        providers={
          providers.length > 0 ? (
            <ProviderButtons providers={providers} />
          ) : undefined
        }
      />
    </div>
  );
}
