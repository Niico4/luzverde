import { describe, expect, it } from 'vitest';

import { incomeSchema } from '@/modules/incomes/schema';
import {
  creditSchema,
  creditTermsSchema,
  settleCreditSchema,
} from '@/modules/obligations/credits/schema';
import {
  accountSchema,
  payAccountSchema,
} from '@/modules/obligations/simple-accounts/schema';

const baseCredit = {
  title: 'Crédito',
  creditorName: '',
  description: '',
  categoryId: '',
  rateType: 'EA',
  startDate: '2026-12-01',
  firstDueDate: '2027-01-01',
  historicalPaidOn: '',
  requestId: '123e4567-e89b-42d3-a456-426614174000',
};

describe('financial schemas accept client-resolver and raw form values', () => {
  it('interprets rates as percentages without treating the dot as a thousands separator', () => {
    const terms = {
      ...baseCredit,
      principal: '100000',
      installmentCount: '2',
      historicalPaidInstallments: '0',
    };
    for (const input of ['0.125', '0,125', 0.125]) {
      expect(
        creditSchema.parse({ ...terms, interestRate: input }),
      ).toMatchObject({
        mode: 'CALCULATED',
        interestRate: '0.125000',
      });
    }
    for (const input of ['1.234,56', '0.0000001', 1000, Infinity]) {
      expect(
        creditSchema.safeParse({ ...terms, interestRate: input }).success,
      ).toBe(false);
    }
  });

  it('rejects fractional cents, non-finite amounts and ambiguous input on both input paths', () => {
    const payment = {
      accountId: '123e4567-e89b-42d3-a456-426614174000',
      idempotencyKey: '223e4567-e89b-42d3-a456-426614174000',
    };
    for (const amount of [
      0.005,
      '0,005',
      '0.005',
      '100.49,00',
      '1 000',
      '$100',
      '1e3',
      '0x10',
      '1_000',
      '  ',
      Infinity,
      NaN,
      Number.MAX_SAFE_INTEGER + 1,
      1_000_000_000_000,
    ]) {
      expect(payAccountSchema.safeParse({ ...payment, amount }).success).toBe(
        false,
      );
    }
  });

  it('accepts the exact persisted amount boundary on form validation', () => {
    const payment = {
      accountId: '123e4567-e89b-42d3-a456-426614174000',
      idempotencyKey: '223e4567-e89b-42d3-a456-426614174000',
    };

    const parsed = payAccountSchema.safeParse({
      ...payment,
      amount: '999999999999.99',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.amount).toBe('999999999999.99');
  });

  it('bounds individual settlement amounts while allowing an aggregated contractual quote', () => {
    const base = {
      creditId: '123e4567-e89b-42d3-a456-426614174000',
      idempotencyKey: '223e4567-e89b-42d3-a456-426614174000',
      amount: '100.00',
    };

    expect(
      settleCreditSchema.safeParse({
        ...base,
        principalRemaining: null,
        contractualRemaining: '999999999999.99',
      }).success,
    ).toBe(true);
    for (const contractualRemaining of [
      '1000000000000.00',
      '1037190082644.62',
      '359999999999996.40',
      '0',
    ]) {
      expect(
        settleCreditSchema.safeParse({
          ...base,
          principalRemaining: null,
          contractualRemaining,
        }).success,
      ).toBe(true);
    }
    for (const contractualRemaining of [
      '1000000000000.001',
      '-1',
      '1e12',
      '1,000.00',
      ' 100.00 ',
      '',
    ]) {
      expect(
        settleCreditSchema.safeParse({
          ...base,
          principalRemaining: '100.00',
          contractualRemaining,
        }).success,
      ).toBe(false);
    }
    expect(
      settleCreditSchema.safeParse({
        ...base,
        principalRemaining: '1000000000000.00',
        contractualRemaining: '100.00',
      }).success,
    ).toBe(false);
    expect(
      settleCreditSchema.safeParse({
        ...base,
        amount: '1000000000000.00',
        principalRemaining: null,
        contractualRemaining: '1037190082644.62',
      }).success,
    ).toBe(false);
  });
  it('parses the raw strings produced by a browser form', () => {
    const result = creditSchema.safeParse({
      ...baseCredit,
      principal: '1200000',
      interestRate: '24',
      installmentCount: '12',
      historicalPaidInstallments: '0',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toMatchObject({
        mode: 'CALCULATED',
        principal: '1200000.00',
        interestRate: '24.000000',
      });
      expect(result.data.installmentCount).toBe(12);
    }
  });

  it('accepts existing numeric inputs and normalizes them to decimal text', () => {
    const result = creditSchema.safeParse({
      ...baseCredit,
      principal: 1_200_000,
      interestRate: 24,
      installmentCount: 12,
      historicalPaidInstallments: 0,
    });

    expect(result.success).toBe(true);
    if (result.success)
      expect(result.data).toMatchObject({ principal: '1200000.00' });
  });

  it('accepts exact known installments without fabricating principal or interest', () => {
    const terms = {
      ...baseCredit,
      mode: 'KNOWN',
      knownInstallmentAmount: '185000,01',
      installmentCount: '24',
      historicalPaidInstallments: '4',
      historicalPaidOn: '2026-12-15',
    };
    const parsed = creditSchema.parse(terms);
    expect(parsed).toMatchObject({
      mode: 'KNOWN',
      knownInstallmentAmount: '185000.01',
    });
    expect(parsed).not.toHaveProperty('principal');
    expect(parsed).not.toHaveProperty('interestRate');
    for (const invalid of ['0', '0.001', '999999999999.99']) {
      expect(
        creditSchema.safeParse({ ...terms, knownInstallmentAmount: invalid })
          .success,
      ).toBe(false);
    }
  });

  it('rejects a grouped amount instead of inferring its meaning', () => {
    const result = creditSchema.safeParse({
      ...baseCredit,
      principal: '500.000',
      interestRate: '0',
      installmentCount: '1',
      historicalPaidInstallments: '0',
    });

    expect(result.success).toBe(false);
  });

  it('rejects zero or negative money', () => {
    expect(
      creditSchema.safeParse({
        ...baseCredit,
        principal: '0',
        interestRate: '0',
        installmentCount: '1',
        historicalPaidInstallments: '0',
      }).success,
    ).toBe(false);
    expect(
      creditSchema.safeParse({
        ...baseCredit,
        principal: '-10',
        interestRate: '0',
        installmentCount: '1',
        historicalPaidInstallments: '0',
      }).success,
    ).toBe(false);
  });

  it('validates account and income numeric fields', () => {
    const account = accountSchema.safeParse({
      type: 'ACCOUNT_PAYABLE',
      title: 'Cuenta',
      counterpartyName: '',
      description: '',
      categoryId: '',
      amount: '500000',
      dueDate: '2027-01-10',
      historicalPaidAmount: '200000',
      historicalPaidOn: '2026-12-01',
      requestId: '123e4567-e89b-42d3-a456-426614174000',
    });
    expect(account.success).toBe(true);
    if (account.success) {
      expect(account.data.amount).toBe('500000.00');
      expect(account.data.historicalPaidAmount).toBe('200000.00');
    }

    const income = incomeSchema.safeParse({
      title: 'Ingreso',
      description: '',
      categoryId: '',
      amount: 2_500_000,
      scheduledDate: '2026-12-07',
      isRecurring: false,
      frequency: '',
      received: true,
      confirmReceived: false,
      requestId: '123e4567-e89b-42d3-a456-426614174000',
    });
    expect(income.success).toBe(true);
    if (income.success) expect(income.data.amount).toBe('2500000.00');
  });

  it('rejects credit plans whose last due date exceeds year 9999', () => {
    const terms = {
      ...baseCredit,
      startDate: '9999-11-01',
      firstDueDate: '9999-12-31',
      principal: '100000',
      interestRate: '0',
      installmentCount: '1',
      historicalPaidInstallments: '0',
    };

    expect(creditSchema.safeParse(terms).success).toBe(true);

    const overflow = creditSchema.safeParse({
      ...terms,
      installmentCount: '2',
    });

    expect(overflow.success).toBe(false);
    expect(overflow.error?.issues.map((issue) => issue.path)).toContainEqual([
      'firstDueDate',
    ]);

    expect(
      creditSchema.safeParse({
        ...terms,
        firstDueDate: '9999-11-30',
        installmentCount: '2',
      }).success,
    ).toBe(true);

    expect(
      creditSchema.safeParse({
        ...baseCredit,
        mode: 'KNOWN',
        startDate: '9999-11-01',
        firstDueDate: '9999-12-31',
        knownInstallmentAmount: '50000',
        installmentCount: '2',
        historicalPaidInstallments: '0',
      }).success,
    ).toBe(false);

    expect(
      creditTermsSchema.safeParse({
        mode: 'CALCULATED',
        principal: '100000',
        interestRate: '0',
        rateType: 'EA',
        installmentCount: '2',
        firstDueDate: '9999-12-31',
      }).success,
    ).toBe(false);
  });

  it('normalizes an ungrouped payment with a decimal comma', () => {
    const payment = payAccountSchema.safeParse({
      accountId: '123e4567-e89b-42d3-a456-426614174000',
      amount: '300,50',
      idempotencyKey: '223e4567-e89b-42d3-a456-426614174000',
    });
    expect(payment.success).toBe(true);
    if (payment.success) expect(payment.data.amount).toBe('300.50');
  });
});
