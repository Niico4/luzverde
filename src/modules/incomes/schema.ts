import { z } from 'zod';

import { money } from '@/lib/money';
import {
  amount,
  isoDate,
  moneyText,
  optionalText,
} from '@/modules/finance/validation';

export const incomeSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Ingresa un nombre.')
      .max(120, 'El nombre es muy largo.'),
    description: optionalText(600),
    categoryId: z.uuid('Selecciona una categoría.').or(z.literal('')),
    amount,
    scheduledDate: isoDate,
    isRecurring: z
      .boolean({
        error: 'Selecciona un tipo de ingreso.',
      })
      .nullable()
      .transform((value, ctx) => {
        if (value === null) {
          ctx.addIssue({
            code: 'custom',
            message: 'Selecciona un tipo de ingreso.',
          });

          return z.NEVER;
        }

        return value;
      }),
    frequency: z
      .enum(['WEEKLY', 'SEMIMONTHLY', 'MONTHLY'])
      .or(z.literal(''))
      .default(''),
    received: z.boolean().default(false),
    confirmReceived: z.boolean().default(false),
    requestId: z.uuid().optional(),
  })
  .refine((data) => !data.isRecurring || data.frequency !== '', {
    path: ['frequency'],
    message: 'Selecciona una frecuencia.',
  });

const editRevisionSchema = z.string().regex(/^[1-9][0-9]{0,18}$/);

export const updateIncomeSchema = incomeSchema.safeExtend({
  id: z.uuid(),
  expectedRevision: editRevisionSchema,
});

export const incomeIdSchema = z.object({
  id: z.uuid(),
});

export const deleteIncomeSchema = incomeIdSchema.extend({
  expectedRevision: editRevisionSchema,
  confirmReceived: z.boolean(),
});

export const endIncomeRecurrenceResultSchema = z.object({
  root_deleted: z.boolean(),
  already_finalized: z.boolean(),
});

export const receiveIncomeSchema = incomeIdSchema.extend({
  expectedAmount: moneyText.pipe(
    z.string().refine((value) => money(value).gt(0), {
      message: 'El importe esperado debe ser mayor a $0.',
    }),
  ),
  idempotencyKey: z.uuid(),
});

export type IncomeInput = z.input<typeof incomeSchema>;
export type IncomeOutput = z.output<typeof incomeSchema>;
