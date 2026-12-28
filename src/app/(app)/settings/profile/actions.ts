'use server';

import {
  type ActionState,
  actionError,
  actionSuccess,
  fieldErrorsFrom,
} from '@/lib/action-state';
import { toUserMessage } from '@/lib/errors';
import { refreshCurrentRoute } from '@/lib/revalidation';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { profileSchema } from './schema';

export async function updateProfileAction(
  input: unknown,
): Promise<ActionState> {
  const parsed = profileSchema.safeParse(input);

  if (!parsed.success) {
    return actionError('Revisa los datos.', fieldErrorsFrom(parsed.error));
  }

  const data = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc('update_profile', {
    p_first_name: data.firstName,
    p_last_name: data.lastName,
    p_avatar_url: data.avatarUrl || '',
  });

  if (error) {
    return actionError(toUserMessage(error));
  }

  refreshCurrentRoute();

  return actionSuccess('Perfil actualizado.');
}
