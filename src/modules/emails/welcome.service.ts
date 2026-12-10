import 'server-only';

import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { dispatchEmail } from '@/modules/notifications/dispatch';

export const dispatchWelcomeEmail = async (userId: string) => {
  const db = createSupabaseAdminClient();

  return dispatchEmail(db, {
    deliveryKind: 'welcome_email',
    userId,
  });
};
