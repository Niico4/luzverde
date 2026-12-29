import { Typography } from '@heroui/react';
import type { Metadata } from 'next';

import { BackLink } from '@/components/back-link';
import { requireUser } from '@/modules/auth/session';

import { ProfileAccess } from './_components/profile-access';
import { ProfileForm } from './_components/profile-form';

export const metadata: Metadata = {
  title: 'Perfil',
};

export default async function ProfilePage() {
  const user = await requireUser();

  return (
    <div className="@container flex min-w-0 flex-col gap-6 pb-6">
      <header className="min-w-0 space-y-4">
        <BackLink href="/settings">Ajustes</BackLink>

        <div className="space-y-1">
          <Typography type="h1">Tu perfil</Typography>

          <p className="typography--body-sm text-muted">
            Administra tu información personal y tus métodos de acceso.
          </p>
        </div>
      </header>

      <ProfileForm
        firstName={user.firstName}
        lastName={user.lastName}
        avatarUrl={user.avatarUrl ?? ''}
        email={user.email}
      />

      <ProfileAccess linked={user.providers} />
    </div>
  );
}
