import 'server-only';

import { redirect } from 'next/navigation';
import { cache } from 'react';

import {
  DataAuthorizationError,
  throwIfDataAuthorizationError,
} from '@/lib/supabase/authorization-error';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { AuthUnavailableError, verifyIdentity } from './identity';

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

  const identity = await verifyIdentity(() => supabase.auth.getUser());
  if (identity.status === 'unavailable') throw new AuthUnavailableError();
  if (identity.status === 'unauthenticated') return null;
  const { user } = identity;

  const {
    data: profile,
    error: profileError,
    status: profileStatus,
  } = await supabase
    .from('users')
    .select('first_name,last_name,email,avatar_url')
    .eq('id', user.id)
    .maybeSingle();

  throwIfDataAuthorizationError(profileError, profileStatus);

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
  const user = await getSessionUser().catch((error: unknown) => {
    if (
      error instanceof DataAuthorizationError &&
      error.reason === 'legal-acceptance-required'
    ) {
      redirect('/accept');
    }
    throw error;
  });

  if (!user) redirect('/login');

  return user;
}
