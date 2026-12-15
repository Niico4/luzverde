import 'server-only';

import { after } from 'next/server';

import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { dispatchEmail } from '@/modules/notifications/dispatch';

export const dispatchWelcomeEmail = async (userId: string) => {
  const db = createSupabaseAdminClient();

  return dispatchEmail(db, {
    deliveryKind: 'welcome_email',
    userId,
  });
};

export function scheduleWelcomeEmail(userId: string) {
  after(async () => {
    try {
      await dispatchWelcomeEmail(userId);
    } catch (error) {
      console.error('No se pudo procesar el correo de bienvenida.', {
        name: error instanceof Error ? error.name : 'UnknownError',
      });
    }
  });
}
