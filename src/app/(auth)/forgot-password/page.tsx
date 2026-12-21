import type { Metadata } from 'next';

import { ForgotPasswordForm } from './forgot-password-form';

export const metadata: Metadata = { title: 'Recuperar contraseña' };

export default async function ForgotPasswordPage({
  searchParams,
}: PageProps<'/forgot-password'>) {
  return (
    <ForgotPasswordForm
      callbackFailed={(await searchParams).error === 'callback'}
    />
  );
}
