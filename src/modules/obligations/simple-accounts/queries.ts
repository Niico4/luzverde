import 'server-only';

import { cache } from 'react';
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

const readAccount = cache(async (accountId: string) => {
  if (!accountRowSchema.shape.id.safeParse(accountId).success) return null;

  const supabase = await createSupabaseServerClient();
  const accountResult = await supabase
    .from('simple_accounts_decimal')
    .select('*')
    .eq('id', accountId)
    .maybeSingle();

  return accountRowSchema
    .nullable()
    .parse(readResult(accountResult, 'cargar la cuenta'));
});

export async function getAccountTitle(accountId: string) {
  if (!accountRowSchema.shape.id.safeParse(accountId).success) return null;

  const supabase = await createSupabaseServerClient();
  const result = await supabase
    .from('simple_accounts_decimal')
    .select('title')
    .eq('id', accountId)
    .maybeSingle();

  return readResult(result, 'cargar el título de la cuenta')?.title ?? null;
}

const historyCount = z.int().nonnegative();
const historyPageSchema = z.object({
  rows: z.array(z.unknown()),
  page: z.int().positive(),
  total: historyCount,
});

const accountDetailSnapshotSchema = z.object({
  account: accountRowSchema,
  payments: historyPageSchema.extend({ rows: paymentRowSchema.array() }),
  reschedules: historyPageSchema.extend({ rows: rescheduleRowSchema.array() }),
});

export async function getAccountForEdit(accountId: string) {
  const account = await readAccount(accountId);
  if (!account) return null;

  const supabase = await createSupabaseServerClient();
  const [payments, reschedules, categoryOptions] = await Promise.all([
    supabase
      .from('payments_decimal')
      .select('id')
      .eq('simple_account_id', accountId)
      .limit(1)
      .maybeSingle(),
    supabase
      .from('rescheduling_records')
      .select('id')
      .eq('simple_account_id', accountId)
      .limit(1)
      .maybeSingle(),
    getCategoryOptions('SIMPLE_ACCOUNT', account.category_id),
  ]);

  return {
    account: {
      ...account,
      category:
        categoryOptions.find(({ id }) => id === account.category_id) ?? null,
    },
    categoryOptions,
    hasPayments: readResult(payments, 'comprobar los pagos') !== null,
    hasReschedules:
      readResult(reschedules, 'comprobar las reprogramaciones') !== null,
  };
}

export async function getAccountDetail(
  accountId: string,
  {
    paymentsPage,
    reschedulesPage,
    movement,
  }: {
    paymentsPage: number;
    reschedulesPage: number;
    movement?: string;
  },
) {
  if (!accountRowSchema.shape.id.safeParse(accountId).success) return null;
  const supabase = await createSupabaseServerClient();
  const [categories, snapshotResult] = await Promise.all([
    loadCategories(supabase),
    supabase.rpc('get_simple_account_detail_snapshot', {
      p_account_id: accountId,
      p_payments_page: paymentsPage,
      p_reschedules_page: reschedulesPage,
      p_movement_id:
        movement && z.guid().safeParse(movement).success ? movement : undefined,
    }),
  ]);

  const snapshot = accountDetailSnapshotSchema
    .nullable()
    .parse(readResult(snapshotResult, 'cargar el detalle de la cuenta'));

  if (!snapshot) return null;

  return {
    account: withCategory(snapshot.account, categories),
    payments: snapshot.payments,
    reschedules: snapshot.reschedules,
  };
}

export type AccountDetail = NonNullable<
  Awaited<ReturnType<typeof getAccountDetail>>
>;
