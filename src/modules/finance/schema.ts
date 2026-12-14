import { z } from 'zod';

import { isValidISODate } from '@/lib/dates';
import { money, parseAmountInput } from '@/lib/money';

import { amount, isoDate, optionalText } from './validation';

const optionalAmount = z.unknown().transform((value, ctx) => {
  if (value === '' || value === null || value === undefined) {
    return '0.00';
  }

  const parsed = parseAmountInput(value);

  if (parsed === null) {
    ctx.addIssue({
      code: 'custom',
      message:
        'Ingresa un monto sin separadores de miles y con hasta dos decimales.',
    });

    return z.NEVER;
  }

  return parsed;
});

export const accountSchema = z
  .object({
    type: z.enum(['ACCOUNT_PAYABLE', 'ACCOUNT_RECEIVABLE']),
    title: z
      .string()
      .trim()
      .min(1, 'Ingresa un nombre.')
      .max(120, 'El nombre es muy largo.'),
    counterpartyName: optionalText(120),
    description: optionalText(600),
    categoryId: z.string().uuid('Selecciona una categoría.').or(z.literal('')),
    amount,
    dueDate: isoDate,
    historicalPaidAmount: optionalAmount,
    historicalPaidOn: z.string().optional().default(''),
    requestId: z.string().uuid().optional(),
  })
  .refine((data) => money(data.historicalPaidAmount).lte(data.amount), {
    path: ['historicalPaidAmount'],
    message: 'El pago histórico no puede superar el monto total.',
  })
  .refine(
    (data) =>
      data.historicalPaidAmount === '0.00' ||
      (isValidISODate(data.historicalPaidOn) && data.historicalPaidOn !== ''),
    {
      path: ['historicalPaidOn'],
      message: 'Indica la fecha del pago histórico.',
    },
  );

export const updateAccountSchema = accountSchema.safeExtend({
  id: z.string().uuid(),
});

export const payAccountSchema = z.object({
  accountId: z.string().uuid(),
  amount,
  idempotencyKey: z.string().uuid(),
});

export const rescheduleSchema = z.object({
  accountId: z.string().uuid(),
  newDueDate: isoDate,
  reason: z
    .string()
    .trim()
    .max(300, 'El motivo es muy largo.')
    .optional()
    .default(''),
  requestId: z.string().uuid().optional(),
});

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
