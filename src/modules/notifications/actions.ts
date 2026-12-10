'use server';

import { revalidatePath } from 'next/cache';

import {
  type ActionState,
  actionError,
  actionSuccess,
} from '@/lib/action-state';
import { toUserMessage } from '@/lib/errors';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { notificationIdSchema, toggleNotificationSchema } from './schema';

export async function updateNotificationPreferencesAction(
  input: unknown,
): Promise<ActionState> {
  const parsed = toggleNotificationSchema.safeParse(input);

  if (!parsed.success) {
    return actionError('Datos no válidos.');
  }

  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc('update_notification_preferences', {
    p_email_enabled: parsed.data.emailEnabled,
  });

  if (error) {
    return actionError(toUserMessage(error));
  }

  revalidatePath('/settings');

  return actionSuccess('Preferencias guardadas.');
}

export async function markNotificationReadAction(
  id: string,
): Promise<ActionState> {
  const parsed = notificationIdSchema.safeParse(id);

  if (!parsed.success) {
    return actionError('Notificación no válida.');
  }

  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc('mark_notification_read', {
    p_notification_id: parsed.data,
  });

  if (error) {
    return actionError(toUserMessage(error));
  }

  revalidatePath('/notifications');
  revalidatePath('/', 'layout');

  return actionSuccess();
}

export async function markAllNotificationsReadAction(): Promise<ActionState> {
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc('mark_all_notifications_read');

  if (error) {
    return actionError(toUserMessage(error));
  }

  revalidatePath('/notifications');
  revalidatePath('/', 'layout');

  return actionSuccess('Todas las notificaciones quedaron como leídas.');
}
