import { z } from 'zod';

import { Constants, type Database } from '@/lib/supabase/database.types';
import { categoryRowSchema } from '@/modules/categories/schema';

import { aggregateMoneyText, moneyText } from './validation';

export { moneyText } from './validation';

const enums = Constants.public.Enums;
const uuid = z.guid();

const date = z.iso.date();
const text = z.string();
const integer = z.number().int();
const rateText = z.string().regex(/^\d+(?:\.\d{1,6})?$/);
type Views = Database['public']['Views'];

export const creditRowSchema = z.object({
  id: uuid,
  user_id: uuid,
  category_id: uuid.nullable(),
  request_id: uuid,
  title: text,
  description: text.nullable(),
  creditor_name: text.nullable(),
  mode: z.enum(enums.credit_mode),
  known_installment_amount: moneyText.nullable(),
  principal_amount: moneyText.nullable(),
  interest_rate: rateText.nullable(),
  rate_type: z.enum(enums.rate_type).nullable(),
  installment_count: integer,
  start_date: date,
  first_due_date: date,
  amortization_type: z.enum(enums.amortization_type).nullable(),
  state: z.enum(enums.credit_state),
  settled_at: text.nullable(),
  settlement_total: moneyText.nullable(),
  created_at: text,
  updated_at: text,
  edit_revision: text,
}) satisfies z.ZodType<Views['credits_decimal']['Row']>;

export const installmentRowSchema = z.object({
  id: uuid,
  credit_id: uuid,
  user_id: uuid,
  installment_number: integer,
  due_date: date,
  principal_amount: moneyText.nullable(),
  interest_amount: moneyText.nullable(),
  total_amount: moneyText,
  remaining_balance: moneyText.nullable(),
  state: z.enum(enums.installment_state),
  paid_at: text.nullable(),
  paid_business_date: date.nullable(),
  created_at: text,
  updated_at: text,
}) satisfies z.ZodType<Views['installments_decimal']['Row']>;

export const accountRowSchema = z.object({
  id: uuid,
  user_id: uuid,
  category_id: uuid.nullable(),
  request_id: uuid,
  title: text,
  description: text.nullable(),
  counterparty_name: text.nullable(),
  type: z.enum(enums.simple_account_type),
  initial_amount: moneyText,
  remaining_balance: moneyText,
  initial_due_date: date,
  due_date: date,
  state: z.enum(enums.simple_account_state),
  paid_at: text.nullable(),
  paid_business_date: date.nullable(),
  created_at: text,
  updated_at: text,
  edit_revision: text,
}) satisfies z.ZodType<Views['simple_accounts_decimal']['Row']>;

export const incomeRowSchema = z.object({
  id: uuid,
  user_id: uuid,
  category_id: uuid.nullable(),
  request_id: uuid,
  title: text,
  description: text.nullable(),
  amount: moneyText,
  is_recurring: z.boolean(),
  recurring_frequency: z.enum(enums.recurring_frequency).nullable(),
  parent_recurring_id: uuid.nullable(),
  scheduled_date: date,
  last_generated_at: text.nullable(),
  generated_through: date.nullable(),
  state: z.enum(enums.income_state),
  received_at: text.nullable(),
  received_business_date: date.nullable(),
  created_at: text,
  updated_at: text,
  generated_period: date.nullable(),
  recurrence_ended_at: text.nullable(),
  recurrence_anchor: date.nullable(),
  edit_revision: text,
}) satisfies z.ZodType<Views['incomes_decimal']['Row']>;

export const paymentRowSchema = z.object({
  id: uuid,
  user_id: uuid,
  installment_id: uuid.nullable(),
  simple_account_id: uuid.nullable(),
  credit_id: uuid.nullable(),
  idempotency_key: uuid,
  amount: moneyText,
  paid_at: text,
  business_date: date,
  recorded_at: text,
  created_at: text,
}) satisfies z.ZodType<Views['payments_decimal']['Row']>;

export const financeSnapshotSchema = z.object({
  today: date,
  categories: z.array(categoryRowSchema),
  credits: z.array(creditRowSchema),
  installments: z.array(installmentRowSchema),
  accounts: z.array(accountRowSchema),
  incomes: z.array(incomeRowSchema),
  payments: z.array(paymentRowSchema),
});
export const incomeSnapshotSchema = financeSnapshotSchema.pick({
  today: true,
  categories: true,
  incomes: true,
});

export const incomeListSnapshotSchema = z.object({
  today: date,
  summary: z.object({
    received_this_month: moneyText,
    pending_amount: moneyText,
    overdue_amount: moneyText,
    pending_count: integer.nonnegative(),
    overdue_count: integer.nonnegative(),
  }),
  total_count: integer.nonnegative(),
  filtered_count: integer.nonnegative(),
  page: integer.positive(),
  page_size: integer.positive(),
  rows: z.array(
    z.object({
      id: uuid,
      title: text,
      amount: moneyText,
      scheduled_date: date,
      state: z.enum(enums.income_state),
      is_recurring: z.boolean(),
      frequency: z.enum(enums.recurring_frequency).nullable(),
      category_name: text.nullable(),
    }),
  ),
});

const overviewCategory = categoryRowSchema.pick({ name: true }).nullable();

const financeOverviewRowsSchema = z.object({
  today: date,
  credits: z.array(
    creditRowSchema
      .pick({
        id: true,
        title: true,
        creditor_name: true,
        installment_count: true,
        state: true,
      })
      .extend({ category: overviewCategory }),
  ),
  installments: z.array(
    installmentRowSchema.pick({
      id: true,
      credit_id: true,
      installment_number: true,
      due_date: true,
      total_amount: true,
      state: true,
    }),
  ),
  accounts: z.array(
    accountRowSchema
      .pick({
        id: true,
        title: true,
        counterparty_name: true,
        type: true,
        remaining_balance: true,
        due_date: true,
        state: true,
      })
      .extend({ category: overviewCategory }),
  ),
  incomes: z.array(
    incomeRowSchema.pick({
      id: true,
      title: true,
      amount: true,
      scheduled_date: true,
      received_business_date: true,
      state: true,
    }),
  ),
  payments: z.array(
    paymentRowSchema
      .pick({
        id: true,
        amount: true,
        business_date: true,
        simple_account_id: true,
        credit_id: true,
      })
      .extend({
        account_type: accountRowSchema.shape.type.nullable(),
        account_title: text.nullable(),
        credit_title: text.nullable(),
      }),
  ),
});

export type FinanceOverviewRows = z.infer<typeof financeOverviewRowsSchema>;

export const financeOverviewSchema = financeOverviewRowsSchema.extend({
  registered: z.object({
    inflow: aggregateMoneyText,
    outflow: aggregateMoneyText,
  }),
});
