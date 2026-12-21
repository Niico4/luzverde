import { parseDate } from '@internationalized/date';
import type { UseFormReturn } from 'react-hook-form';

import { isValidISODate } from '@/lib/dates';

import type { CreditInput, CreditOutput } from './schema';

export type CreditFormInstance = UseFormReturn<
  CreditInput,
  unknown,
  CreditOutput
>;

export const SECTION_CLASS_NAME =
  'min-w-0 space-y-5 rounded-2xl border border-border bg-surface p-4 sm:p-5';

export const MAX_INSTALLMENTS = 360;

export const INTEGER_FORMAT: Intl.NumberFormatOptions = {
  style: 'decimal',
  useGrouping: false,
  maximumFractionDigits: 0,
};

export const toNumber = (value: unknown): number => {
  if (value == null || value === '') return Number.NaN;

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : Number.NaN;
};

export const toNumberInput = (value: number): string =>
  Number.isFinite(value) ? String(value) : '';

export const toCalendarDate = (value: unknown) =>
  typeof value === 'string' && isValidISODate(value) ? parseDate(value) : null;
