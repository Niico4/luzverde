import type { z } from 'zod';
import { z as schema } from 'zod';

import { categoryRowSchema } from '@/modules/categories/schema';
import {
  accountRowSchema,
  creditRowSchema,
  financeSnapshotSchema,
  installmentRowSchema,
} from '@/modules/finance/read-contracts';
import { aggregateMoneyText } from '@/modules/finance/validation';

export const obligationsSnapshotSchema = financeSnapshotSchema
  .pick({ today: true })
  .extend({
    categories: categoryRowSchema.pick({ id: true, name: true }).array(),
    credits: creditRowSchema
      .pick({
        id: true,
        category_id: true,
        title: true,
        creditor_name: true,
        installment_count: true,
        state: true,
      })
      .array(),
    accounts: accountRowSchema
      .pick({
        id: true,
        category_id: true,
        title: true,
        counterparty_name: true,
        type: true,
        initial_amount: true,
        remaining_balance: true,
        due_date: true,
        state: true,
      })
      .array(),
    installments: installmentRowSchema
      .pick({
        id: true,
        credit_id: true,
        installment_number: true,
        due_date: true,
        total_amount: true,
        state: true,
      })
      .array(),
  });

export type ObligationsRows = z.infer<typeof obligationsSnapshotSchema>;
export type ObligationCredit = ObligationsRows['credits'][number] & {
  category: { name: string } | null;
};
export type ObligationAccount = ObligationsRows['accounts'][number] & {
  category: { name: string } | null;
};
export type ObligationInstallment = ObligationsRows['installments'][number];

const date = schema.iso.date();
const uuid = schema.guid();
const money = aggregateMoneyText;
const categoryName = schema.string().nullable();

const creditListRow = schema.object({
  kind: schema.literal('credit'),
  id: uuid,
  title: schema.string(),
  creditor_name: schema.string().nullable(),
  category_name: categoryName,
  installment_count: schema.number().int(),
  state: creditRowSchema.shape.state,
  pending_balance: money,
  paid_count: schema.number().int().nonnegative(),
  installments_count: schema.number().int().nonnegative(),
  next_installment: schema
    .object({
      id: uuid,
      installment_number: schema.number().int(),
      due_date: date,
      total_amount: money,
    })
    .nullable(),
});

const accountListRow = schema.object({
  kind: schema.literal('account'),
  id: uuid,
  title: schema.string(),
  counterparty_name: schema.string().nullable(),
  category_name: categoryName,
  type: accountRowSchema.shape.type,
  state: accountRowSchema.shape.state,
  initial_amount: money,
  remaining_balance: money,
  due_date: date,
});

const installmentListRow = schema.object({
  kind: schema.literal('installment'),
  id: uuid,
  credit_id: uuid,
  title: schema.string(),
  category_name: categoryName,
  amount: money,
  due_date: date,
  installment_number: schema.number().int(),
  installment_count: schema.number().int(),
});

export const obligationsListSnapshotSchema = schema.object({
  today: date,
  summary: schema.object({
    payable: money,
    receivable: money,
    overdue_payable: money,
    overdue_receivable: money,
  }),
  total_count: schema.number().int().nonnegative(),
  filtered_count: schema.number().int().nonnegative(),
  page: schema.number().int().positive(),
  page_size: schema.number().int().positive(),
  rows: schema.array(
    schema.discriminatedUnion('kind', [
      creditListRow,
      accountListRow,
      installmentListRow,
    ]),
  ),
});

export type ObligationsListRow = z.infer<
  typeof obligationsListSnapshotSchema
>['rows'][number];
