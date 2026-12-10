import 'server-only';

import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { dispatchChannel } from '@/modules/notifications/dispatch';

export const dispatchWelcomeEmail = async (userId: string) => {
  const db = createSupabaseAdminClient();

  return dispatchChannel(db, 'email', {
    deliveryKind: 'welcome_email',
    userId,
  });
};
