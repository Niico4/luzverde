import { zodResolver } from '@hookform/resolvers/zod';
import type { Resolver } from 'react-hook-form';

import { isValidISODate } from '@/lib/dates';
import { money, parseAmountInput } from '@/lib/money';

import {
  type AccountInput,
  type AccountOutput,
  accountSchema,
} from '../../schema';

interface AccountFormMode {
  editing: boolean;
  includePreviousPayment: boolean;
}

/** Hidden historical inputs remain mounted, but never participate in validation. */
const baseResolver = zodResolver(accountSchema);

export const createAccountResolver = ({
  editing,
  includePreviousPayment,
}: AccountFormMode): Resolver<AccountInput, unknown, AccountOutput> => {
  return async (values, context, options) => {
    const normalized =
      editing || includePreviousPayment
        ? values
        : {
            ...values,
            historicalPaidAmount: '',
            historicalPaidOn: '',
          };

    const result = await baseResolver(normalized, context, options);

    if (editing || !includePreviousPayment) {
      return result;
    }

    const parsed = parseAmountInput(values.historicalPaidAmount);
    const hasPositiveAmount = parsed !== null && money(parsed).gt(0);
    const hasDate = isValidISODate(values.historicalPaidOn ?? '');

    if (hasPositiveAmount && hasDate) {
      return result;
    }

    return {
      values: {},
      errors: {
        ...result.errors,
        ...(!hasPositiveAmount && !result.errors.historicalPaidAmount
          ? {
              historicalPaidAmount: {
                type: 'required',
                message: 'Ingresa un importe mayor que cero.',
              },
            }
          : {}),
        ...(!hasDate && !result.errors.historicalPaidOn
          ? {
              historicalPaidOn: {
                type: 'required',
                message: 'Selecciona la fecha del movimiento anterior.',
              },
            }
          : {}),
      },
    };
  };
};

interface PreviewValues extends AccountFormMode {
  amount: AccountInput['amount'];
  historicalPaidAmount: AccountInput['historicalPaidAmount'];
}

/** A single calculation for both payable and receivable account previews. */
export const calculateAccountPreview = ({
  amount,
  historicalPaidAmount,
  editing,
  includePreviousPayment,
}: PreviewValues) => {
  const parsedAmount = parseAmountInput(amount);
  const parsedHistorical =
    editing || !includePreviousPayment || historicalPaidAmount === ''
      ? '0.00'
      : parseAmountInput(historicalPaidAmount);

  if (parsedAmount === null || parsedHistorical === null) return null;

  const total = money(parsedAmount);
  const historical = money(parsedHistorical);

  if (total.lte(0) || historical.lt(0) || historical.gt(total)) return null;

  return { total, historical, remaining: total.minus(historical) };
};
