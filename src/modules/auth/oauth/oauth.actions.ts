'use server';

import type { Route } from 'next';
import { redirect } from 'next/navigation';

import { type ActionState, actionError } from '@/lib/action-state';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { getOrigin } from '../origin';
import { oauthProviderSchema } from './oauth.schema';
import { enabledProviders } from './providers';

export const signInWithOAuthAction = async (
  input: unknown,
): Promise<ActionState> => {
  const provider = oauthProviderSchema.safeParse(input);

  if (!provider.success || !enabledProviders().includes(provider.data)) {
    return actionError('Este método de acceso no está disponible.');
  }

  const origin = getOrigin();
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: provider.data,
    options: {
      redirectTo: `${origin}/auth/callback?next=/dashboard`,
    },
  });

  if (error || !data.url) {
    return actionError(
      'No pudimos conectar con el proveedor. Inténtalo nuevamente.',
    );
  }

  redirect(data.url as Route);
};

export const linkOAuthAction = async (input: unknown): Promise<ActionState> => {
  const provider = oauthProviderSchema.safeParse(input);

  if (!provider.success || !enabledProviders().includes(provider.data)) {
    return actionError('Este proveedor no está disponible.');
  }

  const origin = getOrigin();
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase.auth.linkIdentity({
    provider: provider.data,
    options: {
      redirectTo: `${origin}/auth/callback?next=/settings/profile`,
    },
  });

  if (error || !data.url) {
    return actionError('No pudimos vincular tu cuenta. Inténtalo nuevamente.');
  }

  redirect(data.url as Route);
};
