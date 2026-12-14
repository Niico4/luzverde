'use client';

import { createBrowserClient } from '@supabase/ssr';

import { getPublicEnv } from '@/config/public-env';

import type { Database } from './decimal-inputs';

let client: ReturnType<typeof createBrowserClient<Database>> | null = null;

export function createSupabaseBrowserClient() {
  if (client) return client;
  const { supabaseUrl, supabasePublishableKey } = getPublicEnv();
  client = createBrowserClient<Database>(supabaseUrl, supabasePublishableKey);
  return client;
}
