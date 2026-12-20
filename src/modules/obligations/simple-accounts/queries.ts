import 'server-only';

import { z } from 'zod';

import type { Database } from '@/lib/supabase/database.types';
import { readResult } from '@/lib/supabase/read-result';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  getCategoryOptions,
  loadCategories,
} from '@/modules/categories/queries';
import { withCategory } from '@/modules/categories/with-category';
import {
  accountRowSchema,
  paymentRowSchema,
} from '@/modules/finance/read-contracts';

const rescheduleRowSchema = z.object({
  id: z.guid(),
  simple_account_id: z.guid(),
  user_id: z.guid(),
  request_id: z.guid(),
  reason: z.string().nullable(),
  previous_state: accountRowSchema.shape.state,
  previous_due_date: z.iso.date(),
  new_due_date: z.iso.date(),
  rescheduled_at: z.string(),
  created_at: z.string(),
}) satisfies z.ZodType<
  Database['public']['Tables']['rescheduling_records']['Row']
>;

export async function getAccountDetail(accountId: string) {
  const supabase = await createSupabaseServerClient();

  const [categories, accountResult, paymentsResult, reschedulesResult] =
    await Promise.all([
      loadCategories(supabase),

      supabase
        .from('simple_accounts_decimal')
        .select('*')
        .eq('id', accountId)
        .maybeSingle(),

      supabase
        .from('payments_decimal')
        .select('*')
        .eq('simple_account_id', accountId)
        .order('business_date', { ascending: false }),

      supabase
        .from('rescheduling_records')
        .select('*')
        .eq('simple_account_id', accountId)
        .order('created_at', { ascending: false }),
    ]);

  const account = accountRowSchema
    .nullable()
    .parse(readResult(accountResult, 'cargar la cuenta'));

  const payments = paymentRowSchema
    .array()
    .parse(readResult(paymentsResult, 'cargar los pagos de la cuenta'));

  const reschedules = rescheduleRowSchema
    .array()
    .parse(readResult(reschedulesResult, 'cargar las reprogramaciones'));

  if (!account) return null;

  return {
    account: withCategory(account, categories),
    payments: payments.map((payment) => ({
      ...payment,
      account_type: account.type,
      account_title: account.title,
      credit_title: null,
    })),
    reschedules,
    categoryOptions: await getCategoryOptions(
      'SIMPLE_ACCOUNT',
      account.category_id,
    ),
  };
}

export type AccountDetail = NonNullable<
  Awaited<ReturnType<typeof getAccountDetail>>
>;
