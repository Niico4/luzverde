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
