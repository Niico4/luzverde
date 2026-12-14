import { z } from 'zod';

import { amount, isoDate, optionalText } from './validation';

export const incomeSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Ingresa un nombre.')
      .max(120, 'El nombre es muy largo.'),
    description: optionalText(600),
    categoryId: z.string().uuid('Selecciona una categoría.').or(z.literal('')),
    amount,
    scheduledDate: isoDate,
    isRecurring: z.boolean().default(false),
    frequency: z
      .enum(['WEEKLY', 'SEMIMONTHLY', 'MONTHLY'])
      .or(z.literal(''))
      .default(''),
    received: z.boolean().default(false),
    confirmReceived: z.boolean().default(false),
    requestId: z.string().uuid().optional(),
  })
  .refine((data) => !data.isRecurring || data.frequency !== '', {
    path: ['frequency'],
    message: 'Selecciona una frecuencia.',
  });

export const updateIncomeSchema = incomeSchema.safeExtend({
  id: z.string().uuid(),
});

export const idSchema = z.object({
  id: z.string().uuid(),
});
