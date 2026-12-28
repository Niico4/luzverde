import { z } from 'zod';

import { isValidISODate } from '@/lib/dates';
import { parseAmountInput } from '@/lib/money';

export const isoDate = z
  .string()
  .min(1, 'Selecciona una fecha.')
  .refine(
    (value) => value === '' || isValidISODate(value),
    'Ingresa una fecha válida.',
  );

const MONEY_TEXT_PATTERN = /^\d+(?:\.\d{1,2})?$/;

/**
 * Canonical nonnegative decimal text for an individual amount.
 * Calculated totals and sums may exceed MAX_MONEY_AMOUNT and must use
 * aggregateMoneyText instead.
 */
export const moneyText = z
  .string()
  .regex(MONEY_TEXT_PATTERN)
  .refine((value) => parseAmountInput(value) !== null, {
    message: 'El monto supera el límite monetario.',
  });

export const aggregateMoneyText = z.string().regex(MONEY_TEXT_PATTERN);

export const editRevision = z.string().regex(/^[1-9][0-9]{0,18}$/);

export const amount = z.unknown().transform((value, ctx) => {
  const parsed = parseAmountInput(value);

  if (parsed === null || parsed === '0.00') {
    ctx.addIssue({
      code: 'custom',
      message:
        'Ingresa un monto mayor a $0, sin separadores de miles y con hasta dos decimales.',
    });

    return z.NEVER;
  }

  return parsed;
});

export const optionalText = (max: number) =>
  z.string().trim().max(max, 'El texto es muy largo.').optional().default('');
