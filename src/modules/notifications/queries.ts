import 'server-only';

import { cache } from 'react';

import { readResult } from '@/lib/supabase/read-result';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { ensureFreshFinancialState } from '../finance/maintenance';
import { notificationHistorySchema } from './schema';

export const getUnreadNotificationCount = cache(async (): Promise<number> => {
  await ensureFreshFinancialState();

  const supabase = await createSupabaseServerClient();

  const { count, error } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('is_read', false);

  return (
    readResult({ data: count, error }, 'contar notificaciones sin leer') ?? 0
  );
});

export async function getNotifications(page: number) {
  await ensureFreshFinancialState();

  const supabase = await createSupabaseServerClient();

  return notificationHistorySchema.parse(
    readResult(
      await supabase.rpc('notification_history', {
        p_page: page,
      }),
      'cargar las notificaciones',
    ),
  );
}

export async function getNotificationPreferences() {
  const supabase = await createSupabaseServerClient();

  const result = await supabase
    .from('notification_preferences')
    .select('*')
    .maybeSingle();

  return (
    readResult(result, 'cargar las preferencias de notificación') ?? {
      push_enabled: false,
      email_enabled: true,
    }
  );
}

export async function getPushSubscriptionCount(): Promise<number> {
  const supabase = await createSupabaseServerClient();

  const { count, error } = await supabase
    .from('push_subscriptions')
    .select('id', { count: 'exact', head: true });

  return readResult({ data: count, error }, 'contar suscripciones push') ?? 0;
}
