import { z } from 'zod';

import { isValidISODate } from '@/lib/dates';
import { money } from '@/lib/money';

import { amount, isoDate, optionalText } from '../finance/validation';

export const deleteCreditSchema = z.uuid();

const parseCount = (value: unknown): number => {
  if (typeof value === 'number') return value;

  return typeof value === 'string' && /^\d+$/.test(value.trim())
    ? Number(value)
    : Number.NaN;
};

const rateType = z.enum(['EA', 'PERIODIC'], {
  error: 'Selecciona el tipo de tasa.',
});

const rate = z.unknown().transform((value, ctx) => {
  const text =
    typeof value === 'string' || typeof value === 'number'
      ? String(value).trim()
      : '';

  const normalized = text.replace(',', '.');

  if (!/^\d+(?:\.\d{1,6})?$/.test(normalized) || money(normalized).gte(1000)) {
    ctx.addIssue({
      code: 'custom',
      message: 'Ingresa una tasa válida menor al 1000 %.',
    });

    return z.NEVER;
  }

  return money(normalized).toFixed(6);
});

const installmentCount = z.unknown().transform((value, ctx) => {
  const parsed = parseCount(value);

  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 360) {
    ctx.addIssue({
      code: 'custom',
      message: 'Ingresa entre 1 y 360 cuotas.',
    });

    return z.NEVER;
  }

  return parsed;
});

const historicalInstallments = z.unknown().transform((value, ctx) => {
  const parsed = parseCount(value);

  if (!Number.isInteger(parsed) || parsed < 0) {
    ctx.addIssue({
      code: 'custom',
      message: 'Ingresa un número de cuotas válido.',
    });

    return z.NEVER;
  }

  return parsed;
});

const creditScheduleFields = {
  installmentCount,
  firstDueDate: isoDate,
};

const creditTerms = z.discriminatedUnion('mode', [
  z.object({
    ...creditScheduleFields,
    mode: z.literal('CALCULATED'),
    principal: amount,
    interestRate: rate,
    rateType,
  }),

  z
    .object({
      ...creditScheduleFields,
      mode: z.literal('KNOWN'),
      knownInstallmentAmount: amount,
    })
    .refine(
      (terms) =>
        money(terms.knownInstallmentAmount)
          .times(terms.installmentCount)
          .lte('999999999999.99'),
      {
        path: ['knownInstallmentAmount'],
        message: 'El total de las cuotas supera el límite monetario.',
      },
    ),
]);

export const creditTermsSchema = z
  .object({
    mode: z.enum(['CALCULATED', 'KNOWN']).default('CALCULATED'),
    principal: z.unknown().optional(),
    interestRate: z.unknown().optional(),
    rateType: rateType.optional(),
    knownInstallmentAmount: z.unknown().optional(),
    installmentCount: z.unknown(),
    firstDueDate: z.string(),
  })
  .transform((input, ctx) => {
    const result = creditTerms.safeParse(input);

    if (result.success) return result.data;

    for (const { path, message } of result.error.issues) {
      ctx.addIssue({
        code: 'custom',
        path,
        message,
      });
    }

    return z.NEVER;
  });

export const creditSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Ingresa un nombre.')
      .max(120, 'El nombre es muy largo.'),

    creditorName: optionalText(120),
    description: optionalText(600),

    categoryId: z.string().uuid('Selecciona una categoría.').or(z.literal('')),

    startDate: isoDate,
    historicalPaidInstallments: historicalInstallments,
    historicalPaidOn: z.string().optional().default(''),
    requestId: z.string().uuid().optional(),
  })
  .and(creditTermsSchema)
  .refine((data) => data.firstDueDate > data.startDate, {
    path: ['firstDueDate'],
    message: 'El primer vencimiento debe ser posterior a la fecha de inicio.',
  })
  .refine((data) => data.historicalPaidInstallments <= data.installmentCount, {
    path: ['historicalPaidInstallments'],
    message: 'No puede superar el total de cuotas.',
  })
  .refine(
    (data) =>
      data.historicalPaidInstallments === 0 ||
      (isValidISODate(data.historicalPaidOn) && data.historicalPaidOn !== ''),
    {
      path: ['historicalPaidOn'],
      message: 'Indica la fecha del último pago realizado.',
    },
  );

export const updateCreditSchema = creditSchema.and(
  z.object({
    id: z.string().uuid(),
  }),
);

export const payInstallmentSchema = z.object({
  installmentId: z.string().uuid(),
  idempotencyKey: z.string().uuid(),
});

export const settleCreditSchema = z.object({
  creditId: z.string().uuid(),
  idempotencyKey: z.string().uuid(),
  amount,
  principalRemaining: z
    .string()
    .regex(/^\d+(?:\.\d{1,2})?$/)
    .nullable(),
  contractualRemaining: z.string().regex(/^\d+(?:\.\d{1,2})?$/),
});

export type CreditInput = z.input<typeof creditSchema>;
export type CreditOutput = z.output<typeof creditSchema>;
