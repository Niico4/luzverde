'use server';

import { revalidatePath } from 'next/cache';

import { getPublicEnv } from '@/config/public-env';
import {
  type ActionState,
  actionError,
  actionSuccess,
  fieldErrorsFrom,
} from '@/lib/action-state';
import { toUserMessage } from '@/lib/errors';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { clearLogoutNotice, setLogoutNotice } from './logout-notice';
import { profileSchema } from './schema';

export async function signOutAction(): Promise<{
  local: 'absent' | 'present' | 'unknown';
  remote: 'confirmed' | 'unconfirmed';
}> {
  const authOrigin = new URL(getPublicEnv().supabaseUrl).origin;
  const revocation: { remote: 'confirmed' | 'unconfirmed' } = {
    remote: 'unconfirmed',
  };

  const supabase = await createSupabaseServerClient(async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    const method =
      init?.method ?? (input instanceof Request ? input.method : 'GET');
    const scopes = url.searchParams.getAll('scope');
    if (
      url.origin !== authOrigin ||
      url.pathname !== '/auth/v1/logout' ||
      method.toUpperCase() !== 'POST' ||
      scopes.length !== 1 ||
      scopes[0] !== 'local'
    ) {
      return fetch(input, init);
    }

    const response = await fetch(input, { ...init, redirect: 'error' });
    if (
      response.status === 204 &&
      !response.redirected &&
      response.url === url.href
    ) {
      revocation.remote = 'confirmed';
    }
    return response;
  });

  try {
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) {
      console.error('Supabase devolvió un error durante el cierre de sesión.');
    }
  } catch {
    console.error('Fallo inesperado durante el cierre de sesión.');
  }

  // Check whether a local session remains after sign-out.
  // This result is not used to authorize any operation.
  const { remote } = revocation;
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) return { local: 'unknown', remote };
    if (data.session) {
      return { local: 'present', remote };
    }
  } catch {
    return { local: 'unknown', remote };
  }

  if (remote === 'confirmed') await clearLogoutNotice();
  else await setLogoutNotice();

  revalidatePath('/', 'layout');
  return { local: 'absent', remote };
}

export async function updateProfileAction(
  input: unknown,
): Promise<ActionState> {
  const parsed = profileSchema.safeParse(input);

  if (!parsed.success) {
    return actionError('Revisa los datos.', fieldErrorsFrom(parsed.error));
  }

  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc('update_profile', {
    p_first_name: parsed.data.firstName,
    p_last_name: parsed.data.lastName,
    p_avatar_url: parsed.data.avatarUrl || '',
  });

  if (error) return actionError(toUserMessage(error));

  revalidatePath('/', 'layout');

  return actionSuccess('Perfil actualizado.');
}
