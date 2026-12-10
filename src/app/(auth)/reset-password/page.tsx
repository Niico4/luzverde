import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { createSupabaseServerClient } from '@/lib/supabase/server';
import { hasRecoverySession } from '@/modules/auth/recovery-session';

import { ResetPasswordForm } from './reset-password-form';

export const metadata: Metadata = {
  title: 'Nueva contraseña',
};

export default async function ResetPasswordPage() {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/forgot-password');
  }

  if (!(await hasRecoverySession(supabase))) {
    redirect('/dashboard');
  }

  return <ResetPasswordForm />;
}
