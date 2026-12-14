import 'server-only';

import { cache } from 'react';

import { throwIfDataAuthorizationError } from '@/lib/supabase/authorization-error';
import { readResult } from '@/lib/supabase/read-result';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { ensureFreshFinancialState } from '../finance/maintenance';
import type { MaintenanceStatus } from '../finance/maintenance-contracts';
import { notificationHistorySchema } from './schema';

export interface UnreadNotificationSummary {
  count: number | null;
  maintenanceStatus: MaintenanceStatus;
}

export const getUnreadNotificationCount = cache(
  async (): Promise<UnreadNotificationSummary> => {
    const maintenanceStatus = await ensureFreshFinancialState();

    try {
      const supabase = await createSupabaseServerClient();

      const { count, error, status } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('is_read', false);

      throwIfDataAuthorizationError(error, status);

      if (error) {
        console.error('No se pudo contar las notificaciones sin leer.', {
          code: error.code,
        });

        return {
          count: null,
          maintenanceStatus,
        };
      }

      return {
        count,
        maintenanceStatus,
      };
    } catch (error) {
      throwIfDataAuthorizationError(error);

      console.error('Fallo inesperado al contar las notificaciones sin leer.');

      return {
        count: null,
        maintenanceStatus,
      };
    }
  },
);

export async function getNotifications(page: number) {
  const maintenanceStatus = await ensureFreshFinancialState();

  const supabase = await createSupabaseServerClient();

  const history = notificationHistorySchema.parse(
    readResult(
      await supabase.rpc('notification_history', {
        p_page: page,
      }),
      'cargar las notificaciones',
    ),
  );

  return {
    ...history,
    maintenanceStatus,
  };
}

export async function getNotificationPreferences() {
  const supabase = await createSupabaseServerClient();

  const result = await supabase
    .from('notification_preferences')
    .select('email_enabled')
    .maybeSingle();

  const preferences = readResult(
    result,
    'cargar las preferencias de notificación',
  );

  return {
    email_enabled: preferences?.email_enabled ?? false,
  };
}
