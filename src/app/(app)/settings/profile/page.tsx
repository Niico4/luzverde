import { IconArrowLeft } from '@tabler/icons-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { ProfileForm } from '@/app/(app)/settings/profile/profile-form';
import { ProviderButtons } from '@/modules/auth/oauth/provider-buttons';
import { enabledProviders } from '@/modules/auth/oauth/providers';
import { requireUser } from '@/modules/auth/session';

export const metadata: Metadata = { title: 'Perfil' };

export default async function ProfilePage() {
  const user = await requireUser();
  return (
    <div className="pb-6">
      <div className="pt-2">
        <Link
          href="/settings"
          className="text-ink-soft inline-flex min-h-11 items-center gap-1 text-sm font-medium"
        >
          <IconArrowLeft size={17} /> Ajustes
        </Link>
      </div>
      <div className="mt-4 mb-6">
        <h1 className="text-[26px] font-bold tracking-[-0.02em]">Tu perfil</h1>
        <p className="text-ink-soft mt-1 text-sm">
          Así te saludamos dentro de LuzVerde.
        </p>
      </div>
      <ProfileForm
        firstName={user.firstName}
        lastName={user.lastName}
        avatarUrl={user.avatarUrl ?? ''}
        email={user.email}
      />
      <ProviderButtons providers={enabledProviders()} linked={user.providers} />
    </div>
  );
}
