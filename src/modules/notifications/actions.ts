'use server';

import { revalidatePath } from 'next/cache';

import {
  type ActionState,
  actionError,
  actionSuccess,
} from '@/lib/action-state';
import { toUserMessage } from '@/lib/errors';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import {
  notificationIdSchema,
  registerPushSubscriptionSchema,
  removePushSubscriptionSchema,
  toggleNotificationSchema,
} from './schema';

export async function updateNotificationPreferencesAction(
  input: unknown,
): Promise<ActionState> {
  const parsed = toggleNotificationSchema.safeParse(input);

  if (!parsed.success) {
    return actionError('Datos no válidos.');
  }

  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc('update_notification_preferences', {
    p_push_enabled: parsed.data.pushEnabled,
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

export async function registerPushSubscriptionAction(
  input: unknown,
): Promise<ActionState> {
  const parsed = registerPushSubscriptionSchema.safeParse(input);

  if (!parsed.success) {
    return actionError('La suscripción push no es válida.');
  }

  const { endpoint, p256dh, auth, userAgent } = parsed.data;

  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc('register_push_subscription', {
    p_endpoint: endpoint,
    p_p256dh: p256dh,
    p_auth: auth,
    p_user_agent: userAgent,
  });

  if (error) {
    if (error.message === 'PUSH_SUBSCRIPTION_CONFLICT') {
      return actionError(
        'Este dispositivo tiene una suscripción asociada a otra cuenta.',
      );
    }

    return actionError(toUserMessage(error));
  }

  revalidatePath('/settings');

  return actionSuccess('Notificaciones push activadas en este dispositivo.');
}

export async function removePushSubscriptionAction(
  endpoint: string,
): Promise<ActionState> {
  const parsed = removePushSubscriptionSchema.safeParse(endpoint);

  if (!parsed.success) {
    return actionError('La suscripción push no es válida.');
  }

  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc('remove_push_subscription', {
    p_endpoint: parsed.data,
  });

  if (error) {
    return actionError(toUserMessage(error));
  }

  revalidatePath('/settings');

  return actionSuccess('Notificaciones push desactivadas en este dispositivo.');
}
