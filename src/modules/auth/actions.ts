'use server';

import { revalidatePath } from 'next/cache';

import { getPublicEnv } from '@/config/public-env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { clearLogoutNotice, setLogoutNotice } from './logout-notice';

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

    const isLocalLogout =
      url.origin === authOrigin &&
      url.pathname === '/auth/v1/logout' &&
      method.toUpperCase() === 'POST' &&
      scopes.length === 1 &&
      scopes[0] === 'local';

    if (!isLocalLogout) {
      return fetch(input, init);
    }

    const response = await fetch(input, {
      ...init,
      redirect: 'error',
    });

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

    if (error) {
      return { local: 'unknown', remote };
    }

    if (data.session) {
      return { local: 'present', remote };
    }
  } catch {
    return { local: 'unknown', remote };
  }

  if (remote === 'confirmed') {
    await clearLogoutNotice();
  } else {
    await setLogoutNotice();
  }

  revalidatePath('/', 'layout');

  return { local: 'absent', remote };
}
