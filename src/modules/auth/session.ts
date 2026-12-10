import 'server-only';

import { redirect } from 'next/navigation';
import { cache } from 'react';

import { createSupabaseServerClient } from '@/lib/supabase/server';

export type SessionUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  providers: string[];
  avatarUrl: string | null;
};

const metadataString = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile, error: profileError } = await supabase
    .from('users')
    .select('first_name,last_name,email,avatar_url')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError) {
    console.error('No se pudo consultar el perfil.', {
      code: profileError.code,
    });
  }

  const metadata = user.user_metadata ?? {};

  const firstName = profile?.first_name ?? metadataString(metadata.first_name);

  const lastName = profile?.last_name ?? metadataString(metadata.last_name);

  const email = user.email ?? profile?.email ?? '';

  const fullName = `${firstName} ${lastName}`.trim() || email || 'Tu cuenta';

  const providers = [
    ...new Set(user.identities?.map((identity) => identity.provider) ?? []),
  ];

  return {
    id: user.id,
    email,
    firstName,
    lastName,
    fullName,
    providers,
    avatarUrl: profile?.avatar_url ?? null,
  };
});

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();

  if (!user) redirect('/login');

  return user;
}
