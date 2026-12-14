import { z } from 'zod';

import { amount, isoDate, optionalText } from '@/modules/finance/validation';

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

export const updateIncomeSchema = incomeSchema.safeExtend({
  id: z.uuid(),
});

export const incomeIdSchema = z.object({
  id: z.uuid(),
});

export const deleteIncomeSchema = incomeIdSchema.extend({
  confirmReceived: z.boolean(),
});

export type IncomeInput = z.input<typeof incomeSchema>;
export type IncomeOutput = z.output<typeof incomeSchema>;
