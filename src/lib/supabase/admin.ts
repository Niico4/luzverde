import 'server-only';
import { createClient } from '@supabase/supabase-js';

import { getPublicEnv } from '@/config/public-env';
import { requireSupabaseSecretKey } from '@/config/server-env';

import type { Database } from './database.types';

export function createSupabaseAdminClient() {
  const { supabaseUrl } = getPublicEnv();
  return createClient<Database>(supabaseUrl, requireSupabaseSecretKey(), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
