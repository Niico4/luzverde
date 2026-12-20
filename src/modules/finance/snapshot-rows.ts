import { withCategory } from '@/modules/categories/with-category';

import type { financeSnapshotSchema } from './read-contracts';
import type { PaymentWithAccount } from './types';

type FinanceRows = ReturnType<typeof financeSnapshotSchema.parse>;

export function mapFinanceRows(snapshot: FinanceRows) {
  const {
    today,
    credits: creditRows,
    installments,
    accounts: accountRows,
    incomes: incomeRows,
    payments: paymentRows,
  } = snapshot;

  const categories = new Map(
    snapshot.categories.map((category) => [category.id, category]),
  );

  const credits = creditRows.map((row) => withCategory(row, categories));

  const accounts = accountRows.map((row) => withCategory(row, categories));

  const incomes = incomeRows.map((row) => withCategory(row, categories));

  const creditsById = new Map(credits.map((credit) => [credit.id, credit]));

  const accountsById = new Map(
    accounts.map((account) => [account.id, account]),
  );

  const installmentsById = new Map(
    installments.map((installment) => [installment.id, installment]),
  );

  const payments: PaymentWithAccount[] = paymentRows.map((payment) => {
    const account = payment.simple_account_id
      ? accountsById.get(payment.simple_account_id)
      : undefined;

    const installment = payment.installment_id
      ? installmentsById.get(payment.installment_id)
      : undefined;

    const credit = payment.credit_id
      ? creditsById.get(payment.credit_id)
      : installment
        ? creditsById.get(installment.credit_id)
        : undefined;

    return {
      ...payment,
      account_type: account?.type ?? null,
      account_title: account?.title ?? null,
      credit_title: credit?.title ?? null,
    };
  });

  return {
    today,
    credits,
    installments,
    accounts,
    incomes,
    payments,
  };
}
