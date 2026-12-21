import { expect, it } from 'vitest';

import { getAccountEditMode } from './edit-mode';

const account = {
  state: 'pending',
  initial_amount: '100.00',
  remaining_balance: '100.00',
};

it('allows full edits before rescheduling and metadata edits after it', () => {
  expect(getAccountEditMode(account, false, false)).toBe('full');
  expect(getAccountEditMode(account, false, true)).toBe('metadata');
});

it('blocks editing with payments, a reduced balance or a closed account', () => {
  expect(getAccountEditMode(account, true, true)).toBe('paid-history');
  expect(
    getAccountEditMode({ ...account, remaining_balance: '99.99' }, false, true),
  ).toBe('paid-history');
  expect(getAccountEditMode({ ...account, state: 'paid' }, false, false)).toBe(
    'closed',
  );
});
