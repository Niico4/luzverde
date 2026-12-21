import type { z } from 'zod';

import { categoryRowSchema } from '@/modules/categories/schema';
import {
  accountRowSchema,
  creditRowSchema,
  financeSnapshotSchema,
  installmentRowSchema,
} from '@/modules/finance/read-contracts';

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
