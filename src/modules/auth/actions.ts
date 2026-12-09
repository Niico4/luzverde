'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import {
  type ActionState,
  actionError,
  actionSuccess,
  fieldErrorsFrom,
} from '@/lib/action-state';
import { toUserMessage } from '@/lib/errors';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { removePushSubscriptionSchema } from '../notifications/schema';
import { getOrigin } from './origin';
import { enabledProviders } from './providers';
import {
  forgotPasswordSchema,
  loginSchema,
  oauthProviderSchema,
  profileSchema,
  registerSchema,
  resetPasswordSchema,
} from './schema';

export async function loginAction(input: unknown): Promise<ActionState> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return actionError('Revisa los datos.', fieldErrorsFrom(parsed.error));
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return actionError('El correo o la contraseña no son correctos.');
  }

  revalidatePath('/', 'layout');
  redirect('/dashboard');
}

export async function registerAction(input: unknown): Promise<ActionState> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    return actionError('Revisa los datos.', fieldErrorsFrom(parsed.error));
  }

  const origin = getOrigin();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=/dashboard`,
      data: {
        first_name: parsed.data.firstName,
        last_name: parsed.data.lastName,
      },
    },
  });

  if (error) {
    return actionError(
      'No pudimos crear la cuenta. Si ya tienes una, inicia sesión o recupera tu contraseña.',
    );
  }

  if (data.session) {
    revalidatePath('/', 'layout');
    redirect('/dashboard');
  }

  return actionSuccess(
    'Te enviamos un correo para confirmar tu cuenta. Revisa tu bandeja antes de iniciar sesión.',
  );
}

export async function forgotPasswordAction(
  input: unknown,
): Promise<ActionState> {
  const parsed = forgotPasswordSchema.safeParse(input);

  if (!parsed.success) {
    return actionError('Revisa los datos.', fieldErrorsFrom(parsed.error));
  }

  const origin = getOrigin();
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email,
    {
      redirectTo: `${origin}/auth/callback?next=/reset-password`,
    },
  );

  if (error) {
    console.error('Error al solicitar la recuperación de contraseña.', {
      code: error.code,
    });
  }

  return actionSuccess(
    'Si el correo está registrado, te enviamos un enlace para restablecer tu contraseña.',
  );
}

export async function resetPasswordAction(
  input: unknown,
): Promise<ActionState> {
  const parsed = resetPasswordSchema.safeParse(input);

  if (!parsed.success) {
    return actionError('Revisa los datos.', fieldErrorsFrom(parsed.error));
  }

  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    console.error('Error al actualizar la contraseña.', {
      code: error.code,
    });

    return actionError(
      'No pudimos actualizar tu contraseña. Inténtalo nuevamente.',
    );
  }

  revalidatePath('/', 'layout');
  redirect('/dashboard?updated=password');
}

export async function signInWithOAuthAction(
  input: unknown,
): Promise<ActionState> {
  const provider = oauthProviderSchema.safeParse(input);
  if (!provider.success || !enabledProviders().includes(provider.data)) {
    return actionError('Proveedor no válido.');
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
      'Este método de inicio de sesión aún no está configurado. Usa correo y contraseña.',
    );
  }

  redirect(data.url);
}

export async function linkOAuthAction(input: unknown): Promise<ActionState> {
  const provider = oauthProviderSchema.safeParse(input);
  if (!provider.success || !enabledProviders().includes(provider.data)) {
    return actionError('Proveedor no válido.');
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
    return actionError(
      'No pudimos iniciar la vinculación. Verifica la configuración del proveedor en Supabase.',
    );
  }

  redirect(data.url);
}

export async function signOutAction(endpoint?: string): Promise<void> {
  const supabase = await createSupabaseServerClient();

  const parsed = removePushSubscriptionSchema.safeParse(endpoint);

  if (parsed.success) {
    try {
      const { error } = await supabase.rpc('remove_push_subscription', {
        p_endpoint: parsed.data,
      });

      if (error) {
        console.error('No se pudo retirar la suscripción push.', {
          code: error.code,
        });
      }
    } catch {
      console.error('Error al retirar la suscripción push.');
    }
  }

  const { error } = await supabase.auth.signOut({
    scope: 'local',
  });

  if (error) {
    console.error('Error al completar el cierre de sesión.', {
      code: error.code,
    });
  }

  revalidatePath('/', 'layout');
  redirect('/login');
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
