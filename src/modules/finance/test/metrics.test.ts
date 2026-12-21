import { describe, expect, it } from 'vitest';

import {
  buildIncomeItems,
  buildObligations,
  computeFinanceMetrics,
  computeObligationMetrics,
  computeOverviewMetrics,
  obligationState,
} from '../metrics';
import { getFinancialProjection } from '../pending-movements';
import type {
  AccountWithCategory,
  CreditWithCategory,
  IncomeWithCategory,
  InstallmentRow,
  PaymentWithAccount,
} from '../types';
import { getInitialAgendaWindow } from '../weekly-agenda';

function asCredit(partial: Partial<CreditWithCategory>): CreditWithCategory {
  return {
    id: 'credit-1',
    user_id: 'user-1',
    category_id: 'cat-1',
    title: 'Crédito moto',
    creditor_name: 'Banco',
    description: null,
    mode: 'CALCULATED',
    known_installment_amount: null,
    principal_amount: '1000000.00',
    interest_rate: '24.00',
    rate_type: 'EA',
    amortization_type: 'FIXED_PAYMENT',
    installment_count: 12,
    start_date: '2026-01-01',
    first_due_date: '2026-02-01',
    state: 'active',
    settled_at: null,
    settlement_total: null,
    request_id: '00000000-0000-4000-8000-000000000001',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    category: {
      id: 'cat-1',
      name: 'Vivienda',
      entity_scope: 'CREDIT',
      is_system: true,
      user_id: null,
    },
    ...partial,
  } as CreditWithCategory;
}

function asInstallment(partial: Partial<InstallmentRow>): InstallmentRow {
  return {
    id: 'installment-1',
    credit_id: 'credit-1',
    user_id: 'user-1',
    installment_number: 1,
    due_date: '2026-12-25',
    principal_amount: '800.00',
    interest_amount: '200.00',
    total_amount: '1000.00',
    remaining_balance: '0.00',
    state: 'pending',
    paid_at: null,
    paid_business_date: null,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    ...partial,
  } as InstallmentRow;
}

function asAccount(partial: Partial<AccountWithCategory>): AccountWithCategory {
  return {
    id: 'account-1',
    user_id: 'user-1',
    category_id: 'cat-2',
    title: 'Arriendo',
    description: null,
    counterparty_name: 'Inmobiliaria',
    type: 'ACCOUNT_PAYABLE',
    initial_amount: '700.00',
    remaining_balance: '700.00',
    initial_due_date: '2026-12-23',
    due_date: '2026-12-23',
    state: 'pending',
    paid_at: null,
    paid_business_date: null,
    request_id: '00000000-0000-4000-8000-000000000002',
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    category: {
      id: 'cat-2',
      name: 'Servicios',
      entity_scope: 'SIMPLE_ACCOUNT',
      is_system: true,
      user_id: null,
    },
    ...partial,
  } as AccountWithCategory;
}

function asIncome(partial: Partial<IncomeWithCategory>): IncomeWithCategory {
  return {
    id: 'income-1',
    user_id: 'user-1',
    category_id: 'cat-3',
    title: 'Salario',
    description: null,
    amount: '3000.00',
    is_recurring: false,
    recurring_frequency: null,
    parent_recurring_id: null,
    scheduled_date: '2026-12-18',
    state: 'received',
    received_at: '2026-12-18T12:00:00Z',
    received_business_date: '2026-12-18',
    generated_through: null,
    last_generated_at: null,
    request_id: '00000000-0000-4000-8000-000000000003',
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    category: {
      id: 'cat-3',
      name: 'Salario',
      entity_scope: 'INCOME',
      is_system: true,
      user_id: null,
    },
    ...partial,
  } as IncomeWithCategory;
}

function asPayment(partial: Partial<PaymentWithAccount>): PaymentWithAccount {
  return {
    id: 'payment-1',
    user_id: 'user-1',
    installment_id: 'installment-paid',
    simple_account_id: null,
    credit_id: null,
    idempotency_key: '00000000-0000-4000-8000-000000000004',
    amount: '1000.00',
    paid_at: '2026-12-19T12:00:00Z',
    business_date: '2026-12-19',
    recorded_at: '2026-12-19T12:00:00Z',
    created_at: '2026-12-19T12:00:00Z',
    account_type: null,
    account_title: null,
    credit_title: 'Crédito moto',
    ...partial,
  } as PaymentWithAccount;
}

const baseInput = {
  today: '2026-12-20',
  monthStart: '2026-12-01',
  monthEnd: '2026-12-31',
  credits: [asCredit({})],
  installments: [
    asInstallment({
      id: 'i-pending',
      due_date: '2026-12-25',
      total_amount: '1000.00',
    }),
    asInstallment({
      id: 'i-overdue',
      installment_number: 2,
      due_date: '2026-12-19',
      total_amount: '500.00',
      state: 'overdue',
    }),
    asInstallment({
      id: 'i-paid',
      installment_number: 0,
      due_date: '2026-12-10',
      total_amount: '1000.00',
      state: 'paid',
      paid_business_date: '2026-12-10',
    }),
  ],
  accounts: [
    asAccount({
      id: 'a-payable',
      type: 'ACCOUNT_PAYABLE',
      remaining_balance: '700.00',
    }),
    asAccount({
      id: 'a-receivable',
      type: 'ACCOUNT_RECEIVABLE',
      remaining_balance: '400.00',
      due_date: '2026-12-28',
      initial_due_date: '2026-12-28',
      category: null,
    }),
  ],
  incomes: [
    asIncome({
      id: 'income-received',
      amount: '3000.00',
      state: 'received',
      received_business_date: '2026-12-18',
    }),
    asIncome({
      id: 'income-pending',
      amount: '2000.00',
      state: 'pending',
      scheduled_date: '2026-12-25',
      received_at: null,
      received_business_date: null,
      category: null,
    }),
    asIncome({
      id: 'income-next-month',
      amount: '5000.00',
      state: 'pending',
      scheduled_date: '2027-01-05',
      received_at: null,
      received_business_date: null,
      category: null,
    }),
  ],
  payments: [
    asPayment({
      id: 'pay-credit',
      amount: '1000.00',
      business_date: '2026-12-19',
    }),
    asPayment({
      id: 'pay-collection',
      amount: '200.00',
      business_date: '2026-12-18',
      installment_id: null,
      simple_account_id: 'a-receivable',
      account_type: 'ACCOUNT_RECEIVABLE',
      account_title: 'Préstamo a María',
    }),
    asPayment({
      id: 'pay-account',
      amount: '300.00',
      business_date: '2026-12-17',
      installment_id: null,
      simple_account_id: 'a-payable',
      account_type: 'ACCOUNT_PAYABLE',
      account_title: 'Arriendo',
    }),
  ],
};

describe('initial agenda window', () => {
  it.each([
    ['1001-01-01', ['1000-12-29', '1001-01-05', '1001-01-12']],
    [
      '2026-12-20',
      ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28'],
    ],
    ['9998-12-31', ['9998-12-14', '9998-12-21', '9998-12-28']],
    ['9999-12-31', []],
  ] as const)(
    'limits the weeks around %s to the Agenda range',
    (date, mondays) => {
      const metrics = computeFinanceMetrics(baseInput);
      const { weeks, pendingMovements } = getInitialAgendaWindow(
        { ...baseInput, metrics },
        date,
      );

      expect(weeks.map(({ monday }) => monday)).toEqual(mondays);
      expect(
        weeks.every(({ byDate }) => Object.keys(byDate).length === 7),
      ).toBe(true);
      expect(pendingMovements).toHaveLength(6);
    },
  );
});

describe('finance metrics', () => {
  it('projects known installments using only their contractual amounts', () => {
    const snapshot = {
      ...baseInput,
      today: '2026-12-10',
      credits: [
        asCredit({
          mode: 'KNOWN',
          known_installment_amount: '185000.49',
          principal_amount: null,
          interest_rate: null,
          rate_type: null,
          amortization_type: null,
        }),
      ],
      accounts: [],
      incomes: [],
      payments: [],
      installments: ['2026-12-09', '2026-12-11'].map((due_date, index) =>
        asInstallment({
          id: `known-${index}`,
          installment_number: index + 1,
          due_date,
          principal_amount: null,
          interest_amount: null,
          remaining_balance: null,
          total_amount: '185000.49',
          state: 'pending',
        }),
      ),
    };
    const metrics = computeOverviewMetrics(snapshot, {
      inflow: '0.00',
      outflow: '0.00',
    });

    expect(metrics.overdueAmount).toBe('185000.49');
    expect(metrics.payablePending).toBe('370000.98');
    expect(metrics.monthOutflow).toBe('370000.98');
    const { pendingMovements } = getInitialAgendaWindow(
      { ...snapshot, metrics },
      snapshot.today,
    );
    expect(
      getFinancialProjection(pendingMovements, snapshot.today).payable,
    ).toBe('185000.49');
  });

  it.each([
    ['999999999999.99', '999999999999.98', '0.01'],
    ['999999999999.99', '999999999999.99', '0.00'],
    ['999999999999.98', '999999999999.99', '-0.01'],
  ])(
    'combines registered aggregates %s and %s without changing the agenda',
    (inflow, outflow, net) => {
      const full = {
        ...baseInput,
        incomes: [
          ...baseInput.incomes.filter((income) => income.state === 'pending'),
          asIncome({
            amount: inflow,
            scheduled_date: '2026-12-27',
            received_business_date: '2026-06-01',
          }),
        ],
        payments: [asPayment({ amount: outflow, business_date: '2026-06-01' })],
      };
      const compact = {
        ...full,
        incomes: full.incomes.filter((income) => income.state === 'pending'),
        payments: [],
        installments: full.installments.filter(
          (installment) => installment.state !== 'paid',
        ),
      };
      const original = computeFinanceMetrics(full);
      const overview = computeOverviewMetrics(compact, { inflow, outflow });

      expect(overview.availableToday).toBe(net);
      expect(original).toMatchObject(overview);
      expect(
        getInitialAgendaWindow({ ...compact, metrics: overview }, full.today),
      ).toEqual(
        getInitialAgendaWindow({ ...full, metrics: original }, full.today),
      );
    },
  );

  it('projects four materialized weekly incomes without counting them as received', () => {
    const today = '2028-01-01';
    const root = asIncome({
      id: 'weekly',
      is_recurring: true,
      recurring_frequency: 'WEEKLY',
      scheduled_date: today,
      received_business_date: today,
      amount: '100.25',
    });
    const children = [
      '2028-01-08',
      '2028-01-15',
      '2028-01-22',
      '2028-01-29',
    ].map((date) =>
      asIncome({
        ...root,
        id: date,
        parent_recurring_id: root.id,
        generated_period: date,
        scheduled_date: date,
        state: 'pending',
        received_at: null,
        received_business_date: null,
      }),
    );
    const snapshot = {
      today,
      monthStart: today,
      monthEnd: '2028-01-31',
      accounts: [],
      payments: [],
      credits: [],
      installments: [],
      incomes: [root, ...children],
    };
    const metrics = computeFinanceMetrics(snapshot);
    const { pendingMovements } = getInitialAgendaWindow(
      { ...snapshot, metrics },
      today,
    );
    const projection = getFinancialProjection(pendingMovements, today);
    expect(projection.weeks.map((week) => week.receivable)).toEqual([
      '100.25',
      '100.25',
      '100.25',
      '100.25',
    ]);
    expect(projection.receivable).toBe('401.00');
    expect(metrics.monthInflow).toBe('401.00');
    expect(metrics.availableToday).toBe('100.25');
  });
  it('serializes large cash and category totals without losing cents', () => {
    const amount = '999999999999.99';
    const metrics = computeFinanceMetrics({
      ...baseInput,
      credits: [],
      installments: [],
      payments: [],
      incomes: Array.from({ length: 71 }, (_, index) =>
        asIncome({ id: `income-${index}`, amount }),
      ),
      accounts: Array.from({ length: 71 }, (_, index) =>
        asAccount({
          id: `account-${index}`,
          remaining_balance: amount,
          initial_amount: amount,
        }),
      ),
    });
    expect(JSON.parse(JSON.stringify(metrics)).availableToday).toBe(
      '70999999999999.29',
    );
    expect(metrics.payablePending).toBe('70999999999999.29');
    expect(metrics.distribution[0]?.amount).toBe('70999999999999.29');
  });
  it('separates real flows from monthly projections', () => {
    const metrics = computeFinanceMetrics(baseInput);

    expect(metrics.realInflow).toBe('3200.00');
    expect(metrics.realOutflow).toBe('1300.00');
    expect(metrics.availableToday).toBe('1900.00');
    expect(metrics.monthInflow).toBe('2400.00');
    expect(metrics.monthOutflow).toBe('2200.00');
    expect(metrics.projectedMonth).toBe('200.00');
  });

  it('computes pending, receivable and overdue totals', () => {
    const metrics = computeFinanceMetrics(baseInput);
    expect(metrics.payablePending).toBe('2200.00');
    expect(metrics.receivablePending).toBe('400.00');
    expect(metrics.overdueAmount).toBe('500.00');
    expect(metrics.overdueCount).toBe(1);
    expect(metrics.paidThisMonth).toBe('1300.00');
    expect(metrics.receivedThisMonth).toBe('3000.00');
    expect(metrics.totalInflowThisMonth).toBe('3200.00');
  });

  it('builds a category distribution without mixing receivables', () => {
    const metrics = computeFinanceMetrics(baseInput);
    expect(metrics.distribution.map((item) => item.name)).toEqual([
      'Vivienda',
      'Servicios',
    ]);
    expect(metrics.distribution[0]?.amount).toBe('1500.00');
    expect(metrics.distribution[1]?.amount).toBe('700.00');
  });

  it('does not count payments after today as real', () => {
    const metrics = computeFinanceMetrics({
      ...baseInput,
      payments: [
        ...baseInput.payments,
        asPayment({
          id: 'future-payment',
          amount: '9999.00',
          business_date: '2026-12-28',
        }),
      ],
    });
    expect(metrics.realOutflow).toBe('1300.00');
    expect(metrics.paidThisMonth).toBe('1300.00');
  });
});

describe('obligations', () => {
  it('preserves the four totals and agenda with only the projected rows', () => {
    const input = {
      ...baseInput,
      accounts: [
        ...baseInput.accounts,
        asAccount({
          id: 'receivable-overdue',
          type: 'ACCOUNT_RECEIVABLE',
          due_date: '2026-12-19',
          remaining_balance: '12.34',
        }),
        asAccount({ id: 'paid', state: 'paid', remaining_balance: '0.00' }),
      ],
    };
    const original = computeFinanceMetrics(input);
    const projected = computeObligationMetrics({
      today: input.today,
      credits: input.credits,
      accounts: input.accounts,
      installments: input.installments.map(
        ({
          id,
          credit_id,
          installment_number,
          due_date,
          total_amount,
          state,
        }) => ({
          id,
          credit_id,
          installment_number,
          due_date,
          total_amount,
          state,
        }),
      ),
    });

    expect(projected).toMatchObject({
      payablePending: original.payablePending,
      receivablePending: original.receivablePending,
      overdueAmount: original.overdueAmount,
      overdueReceivable: '12.34',
      upcomingObligations: original.upcomingObligations,
    });
  });

  it('orders open obligations by direction and effective date, linking to the parent', () => {
    const obligations = buildObligations(
      [...baseInput.installments, asInstallment({ state: 'settled' })],
      baseInput.credits,
      [
        ...baseInput.accounts,
        asAccount({ state: 'paid', remaining_balance: '0.00' }),
        asAccount({
          id: 'moved',
          type: 'ACCOUNT_RECEIVABLE',
          state: 'rescheduled',
          initial_due_date: '2026-12-28',
          due_date: '2026-12-18',
          remaining_balance: '12.34',
        }),
      ],
      baseInput.today,
    );
    expect(
      obligations.map(({ direction, dueDate, href, amount, state }) => [
        direction,
        dueDate,
        href,
        amount,
        state,
      ]),
    ).toEqual([
      ['OUTFLOW', '2026-12-19', '/credits/credit-1', '500.00', 'overdue'],
      ['OUTFLOW', '2026-12-23', '/accounts/a-payable', '700.00', 'soon'],
      ['OUTFLOW', '2026-12-25', '/credits/credit-1', '1000.00', 'soon'],
      ['INFLOW', '2026-12-18', '/accounts/moved', '12.34', 'overdue'],
      ['INFLOW', '2026-12-28', '/accounts/a-receivable', '400.00', 'pending'],
    ]);
  });

  it('classifies due dates consistently', () => {
    expect(obligationState('2026-12-19', '2026-12-20')).toBe('overdue');
    expect(obligationState('2026-12-20', '2026-12-20')).toBe('today');
    expect(obligationState('2026-12-27', '2026-12-20')).toBe('soon');
    expect(obligationState('2026-12-28', '2026-12-20')).toBe('pending');
  });

  it('sorts incomes chronologically', () => {
    const items = buildIncomeItems(baseInput.incomes);
    expect(items.map((item) => item.id)).toEqual([
      'income-received',
      'income-pending',
      'income-next-month',
    ]);
  });
});
