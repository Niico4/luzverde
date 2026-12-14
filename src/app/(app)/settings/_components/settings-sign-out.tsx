'use client';

import { Button, Spinner } from '@heroui/react';
import { IconLogout } from '@tabler/icons-react';

import { useSignOut } from '@/modules/auth/auth-session-provider';

export const SettingsSignOut = () => {
  const { pending, signOut } = useSignOut();

  return (
    <Button
      type="button"
      variant="ghost"
      isDisabled={pending}
      aria-busy={pending}
      onPress={() => signOut()}
      className="flex h-auto min-h-16 w-full min-w-0 justify-start gap-3 rounded-xl p-3 text-left text-red-600"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
        {pending ? (
          <Spinner size="sm" color="current" aria-hidden="true" />
        ) : (
          <IconLogout size={22} strokeWidth={1.75} aria-hidden="true" />
        )}
      </span>

      <span className="typography--body font-medium">
        {pending ? 'Cerrando sesión…' : 'Cerrar sesión'}
      </span>
    </Button>
  );
};
