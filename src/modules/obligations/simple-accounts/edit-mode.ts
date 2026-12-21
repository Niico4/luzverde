import { money } from '@/lib/money';

export function getAccountEditMode(
  account: { state: string; remaining_balance: string; initial_amount: string },
  hasPayments: boolean,
  hasReschedules: boolean,
) {
  const balance = money(account.remaining_balance);
  if (account.state === 'paid' || !balance.gt(0)) return 'closed';
  if (hasPayments || balance.lt(account.initial_amount)) return 'paid-history';
  return hasReschedules ? 'metadata' : 'full';
}
