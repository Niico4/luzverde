'use client';

import { SubmitButton } from '@/components/ui/submit-button';
import { useSignOut } from '@/modules/auth/auth-session-provider';

export function SignOutForm() {
  const { pending, signOut } = useSignOut();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        signOut();
      }}
    >
      <SubmitButton pending={pending} pendingLabel="Cerrando sesión…">
        Confirmar cierre de sesión
      </SubmitButton>
    </form>
  );
}
