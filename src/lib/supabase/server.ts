import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

import { getPublicEnv } from '@/config/public-env';
import { measurePerformance, performanceEnabled } from '@/lib/performance';
import { getPerformanceContext } from '@/lib/performance-request';

import type { Database } from './decimal-inputs';

// Log only fixed API names, never URLs, search parameters or request bodies.
const measuredOperations = new Set([
  'auth/v1/user',
  'rest/v1/users',
  'rest/v1/categories',
  'rest/v1/hidden_categories',
  'rest/v1/credits_decimal',
  'rest/v1/simple_accounts_decimal',
  'rest/v1/incomes_decimal',
  'rest/v1/installments_decimal',
  'rest/v1/payments_decimal',
  'rest/v1/notifications',
  ...[
    'get_finance_overview_snapshot',
    'get_finance_snapshot',
    'get_income_snapshot',
    'get_agenda_week_snapshot',
    'refresh_my_financial_state',
    'get_credit_settlement_quote',
    'notification_history',
    'create_simple_account',
    'update_simple_account',
    'delete_simple_account',
    'reschedule_simple_account',
    'pay_simple_account',
    'create_credit',
    'update_credit',
    'delete_credit',
    'pay_installment',
    'settle_credit',
    'create_income',
    'update_income',
    'delete_income',
    'receive_income',
    'end_income_recurrence',
    'create_category',
    'update_category',
    'delete_category',
    'set_category_hidden',
  ].map((name) => `rest/v1/rpc/${name}`),
]);

export async function createSupabaseServerClient(fetchOverride?: typeof fetch) {
  const cookieStore = await cookies();
  const { supabaseUrl, supabasePublishableKey } = getPublicEnv();
  const context = performanceEnabled()
    ? await getPerformanceContext()
    : undefined;
  let transport = fetchOverride;
  if (context) {
    const fetchSupabase = fetchOverride ?? fetch;
    transport = (input, init) => {
      const url = new URL(input instanceof Request ? input.url : input);
      const operation = url.pathname.slice(1);
      if (
        url.origin !== new URL(supabaseUrl).origin ||
        !measuredOperations.has(operation)
      ) {
        return fetchSupabase(input, init);
      }
      return measurePerformance(context, `supabase.headers.${operation}`, () =>
        fetchSupabase(input, init),
      );
    };
  }

  return createServerClient<Database>(supabaseUrl, supabasePublishableKey, {
    ...(transport && { global: { fetch: transport } }),
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components cannot write cookies. Middleware refreshes the session.
        }
      },
    },
  });
}
