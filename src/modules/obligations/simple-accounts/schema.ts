import { z } from 'zod';

import { isValidISODate, todayInBogota } from '@/lib/dates';
import { money, parseAmountInput } from '@/lib/money';
import {
  amount,
  editRevision,
  isoDate,
  optionalText,
} from '@/modules/finance/validation';

const optionalAmount = z.unknown().transform((value, ctx) => {
  if (value === '' || value === null || value === undefined) {
    return '0.00';
  }

  const parsed = parseAmountInput(value);

  if (parsed === null || money(parsed).lt(0)) {
    ctx.addIssue({
      code: 'custom',
      message:
        'Ingresa un monto válido, sin separadores de miles y con hasta dos decimales.',
    });

    return z.NEVER;
  }

  return parsed;
});

const accountBaseSchema = z.object({
  type: z.enum(['ACCOUNT_PAYABLE', 'ACCOUNT_RECEIVABLE']),
  title: z
    .string()
    .trim()
    .min(1, 'Ingresa un nombre.')
    .max(120, 'El nombre es muy largo.'),
  counterpartyName: optionalText(120),
  description: optionalText(600),
  categoryId: z.uuid('Selecciona una categoría.').or(z.literal('')),
  amount,
  dueDate: isoDate,
});

export const accountSchema = accountBaseSchema
  .extend({
    historicalPaidAmount: optionalAmount,
    historicalPaidOn: z.string().optional().default(''),
    requestId: z.uuid().optional(),
  })
  .refine((data) => money(data.historicalPaidAmount).lte(data.amount), {
    path: ['historicalPaidAmount'],
    message: 'El monto histórico no puede superar el monto total.',
  })
  .refine(
    (data) => {
      if (money(data.historicalPaidAmount).eq(0)) {
        return true;
      }

      return (
        isValidISODate(data.historicalPaidOn) &&
        data.historicalPaidOn <= todayInBogota()
      );
    },
    {
      path: ['historicalPaidOn'],
      message: 'Indica una fecha válida que no sea futura.',
    },
  );

export const createAccountActionSchema = accountSchema.safeExtend({
  requestId: z.uuid(),
});

export const updateAccountSchema = accountBaseSchema.extend({
  id: z.uuid(),
  expectedRevision: editRevision,
});

export const deleteAccountSchema = z.object({
  id: z.uuid(),
  expectedRevision: editRevision,
});

export const payAccountSchema = z.object({
  accountId: z.uuid(),
  amount,
  idempotencyKey: z.uuid(),
});

export const rescheduleSchema = z.object({
  accountId: z.uuid(),
  expectedRevision: editRevision,
  newDueDate: isoDate,
  reason: z
    .string()
    .trim()
    .max(300, 'El motivo es muy largo.')
    .optional()
    .default(''),
  requestId: z.uuid().optional(),
});

export const rescheduleAccountActionSchema = rescheduleSchema.extend({
  requestId: z.uuid(),
});

export type AccountInput = z.input<typeof accountSchema>;
export type AccountOutput = z.output<typeof accountSchema>;
