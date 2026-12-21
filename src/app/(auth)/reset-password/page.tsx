import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  AUTH_UNAVAILABLE_MESSAGE,
  verifyIdentity,
} from '@/modules/auth/identity';
import { checkRecoverySession } from '@/modules/auth/recovery-session';

import { ResetPasswordForm } from './reset-password-form';

export const metadata: Metadata = {
  title: 'Nueva contraseña',
};

export default async function ResetPasswordPage() {
  const supabase = await createSupabaseServerClient();

  const identity = await verifyIdentity(() => supabase.auth.getUser());
  if (identity.status === 'unauthenticated') {
    redirect('/forgot-password');
  }

  const recovery =
    identity.status === 'unavailable'
      ? 'unavailable'
      : await checkRecoverySession(supabase);
  if (recovery === 'unavailable') {
    return (
      <section className="space-y-3">
        <h1 className="typography--h1">Verificación pendiente</h1>
        <p role="alert">{AUTH_UNAVAILABLE_MESSAGE}</p>
        <a href="/reset-password" className="text-accent underline">
          Reintentar
        </a>
      </section>
    );
  }
  if (recovery !== 'valid') {
    redirect('/dashboard');
  }

  return <ResetPasswordForm />;
}
