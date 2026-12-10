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
import { profileSchema } from './schema';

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
