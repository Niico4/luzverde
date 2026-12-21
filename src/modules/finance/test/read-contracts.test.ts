import { describe, expect, it } from 'vitest';

import { readResult } from '@/lib/supabase/read-result';

import {
  financeOverviewSchema,
  financeSnapshotSchema,
  paymentRowSchema,
} from '../read-contracts';

describe('PostgreSQL read boundary', () => {
  const empty = {
    today: '2026-12-07',
    categories: [],
    credits: [],
    installments: [],
    accounts: [],
    incomes: [],
    payments: [],
  };

  it('distinguishes absent rows, empty collections and failed reads', () => {
    expect(
      paymentRowSchema
        .nullable()
        .parse(readResult({ data: null, error: null }, 'leer')),
    ).toBeNull();
    expect(financeSnapshotSchema.parse(empty).payments).toEqual([]);
    expect(
      financeSnapshotSchema.safeParse({ ...empty, payments: null }).success,
    ).toBe(false);
    const error = new Error('database unavailable');
    expect(() => readResult({ data: null, error }, 'leer')).toThrow(
      'No se pudo leer.',
    );
  });

  it('accepts exact decimal text and rejects numeric or missing fields', () => {
    const id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
    const payment = {
      id,
      user_id: id,
      installment_id: null,
      simple_account_id: id,
      credit_id: null,
      idempotency_key: id,
      amount: '999999999999.99',
      business_date: '2026-12-07',
      paid_at: '2026-12-07T12:00:00+00:00',
      recorded_at: '2026-12-07T12:00:00+00:00',
      created_at: '2026-12-07T12:00:00+00:00',
    };
    expect(
      financeSnapshotSchema.parse({ ...empty, payments: [payment] }).payments[0]
        ?.amount,
    ).toBe(payment.amount);
    expect(
      paymentRowSchema.safeParse({ ...payment, amount: 100.49 }).success,
    ).toBe(false);
    expect(
      paymentRowSchema.safeParse({ ...payment, amount: undefined }).success,
    ).toBe(false);
    expect(
      paymentRowSchema.safeParse({
        ...payment,
        amount: '1000000000000.00',
      }).success,
    ).toBe(false);
  });

  it('allows calculated aggregates beyond the individual amount limit', () => {
    const overview = financeOverviewSchema.parse({
      ...empty,
      registered: {
        inflow: '1000000000000.00',
        outflow: '2500000000000.50',
      },
    });

    expect(overview.registered).toEqual({
      inflow: '1000000000000.00',
      outflow: '2500000000000.50',
    });
  });
});
