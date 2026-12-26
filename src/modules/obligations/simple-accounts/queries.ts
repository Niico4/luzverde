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

import { ACCOUNT_HISTORY_PAGE_SIZE } from './history-pagination';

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

async function accountLookup(accountId: string) {
  if (!accountRowSchema.shape.id.safeParse(accountId).success) return null;

  const supabase = await createSupabaseServerClient();
  return { supabase, query: supabase.from('simple_accounts_decimal') };
}

export async function getAccountTitle(accountId: string) {
  const lookup = await accountLookup(accountId);
  if (!lookup) return null;

  const result = await lookup.query
    .select('title')
    .eq('id', accountId)
    .maybeSingle();

  return readResult(result, 'cargar el título de la cuenta')?.title ?? null;
}

async function readAccount(
  query: NonNullable<Awaited<ReturnType<typeof accountLookup>>>['query'],
  accountId: string,
) {
  const accountResult = await query
    .select('*')
    .eq('id', accountId)
    .maybeSingle();

  return accountRowSchema
    .nullable()
    .parse(readResult(accountResult, 'cargar la cuenta'));
}

export async function getAccountForEdit(accountId: string) {
  const lookup = await accountLookup(accountId);
  if (!lookup) return null;

  const { supabase, query } = lookup;
  const account = await readAccount(query, accountId);
  if (!account) return null;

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
  const lookup = await accountLookup(accountId);
  if (!lookup) return null;

  const { supabase, query } = lookup;
  const account = await readAccount(query, accountId);
  if (!account) return null;
  if (movement && z.guid().safeParse(movement).success) {
    const target = readResult(
      await supabase
        .from('payments_decimal')
        .select('id,business_date,recorded_at')
        .eq('simple_account_id', accountId)
        .eq('id', movement)
        .maybeSingle(),
      'buscar el movimiento',
    );
    if (target) {
      const { business_date: day, recorded_at: recorded, id } = target;
      const newer = await supabase
        .from('payments_decimal')
        .select('id', { count: 'exact', head: true })
        .eq('simple_account_id', accountId)
        .or(
          `business_date.gt.${day},and(business_date.eq.${day},recorded_at.gt.${recorded}),and(business_date.eq.${day},recorded_at.eq.${recorded},id.gt.${id})`,
        );
      readResult(newer, 'localizar la página del movimiento');
      paymentsPage =
        Math.floor(
          historyCount.parse(newer.count) / ACCOUNT_HISTORY_PAGE_SIZE,
        ) + 1;
    }
  }

  const [categories, payments, reschedules] = await Promise.all([
    loadCategories(supabase),
    readHistoryPage(
      paymentsPage,
      (from, to) =>
        supabase
          .from('payments_decimal')
          .select('*', { count: 'exact' })
          .eq('simple_account_id', accountId)
          .order('business_date', { ascending: false })
          .order('recorded_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, to),
      paymentRowSchema.array(),
      'cargar los pagos de la cuenta',
    ),
    readHistoryPage(
      reschedulesPage,
      (from, to) =>
        supabase
          .from('rescheduling_records')
          .select('*', { count: 'exact' })
          .eq('simple_account_id', accountId)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, to),
      rescheduleRowSchema.array(),
      'cargar las reprogramaciones',
    ),
  ]);

  return {
    account: withCategory(account, categories),
    payments,
    reschedules,
  };
}

const historyCount = z.int().nonnegative();

async function readHistoryPage<T>(
  page: number,
  query: (
    from: number,
    to: number,
  ) => PromiseLike<{
    data: unknown;
    status: number;
    error: { code: string } | null;
    count: number | null;
  }>,
  schema: z.ZodType<T>,
  operation: string,
) {
  const offset = (page - 1) * ACCOUNT_HISTORY_PAGE_SIZE;
  let result = await query(offset, offset + ACCOUNT_HISTORY_PAGE_SIZE - 1);
  if (page > 1 && result.status === 416 && result.error?.code === 'PGRST103') {
    page = 1;
    result = await query(0, ACCOUNT_HISTORY_PAGE_SIZE - 1);
  }
  return {
    rows: schema.parse(readResult(result, operation)),
    page,
    total: historyCount.parse(result.count),
  };
}

export type AccountDetail = NonNullable<
  Awaited<ReturnType<typeof getAccountDetail>>
>;
