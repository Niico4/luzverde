import { describe, expect, it } from 'vitest';

import { agendaWeekResponseSchema } from '../agenda-contracts';

describe('respuesta semanal de agenda', () => {
  const monday = '2028-01-03';
  const movement = {
    id: 'fixture',
    type: 'Pago',
    title: 'Pago registrado',
    date: monday,
    amount: '81.25',
    href: '/obligations',
    description: 'Pago de prueba',
    overdue: false,
  };

  it.each(['succeeded', 'unconfirmed'])(
    'acepta el estado %s',
    (maintenanceStatus) => {
      expect(
        agendaWeekResponseSchema.parse({
          maintenanceStatus,
          week: { monday, byDate: { [monday]: [movement] } },
        }).week.byDate[monday],
      ).toEqual([movement]);
    },
  );

  it.each([
    ['2028-01-04', monday, ['byDate', '2028-01-04', 0, 'date']],
    ['2028-01-02', '2028-01-02', ['byDate', '2028-01-02']],
    ['2028-01-10', '2028-01-10', ['byDate', '2028-01-10']],
  ] as const)(
    'rechaza el movimiento del %s con fecha %s',
    (key, date, path) => {
      const result = agendaWeekResponseSchema.safeParse({
        maintenanceStatus: 'succeeded',
        week: { monday, byDate: { [key]: [{ ...movement, date }] } },
      });
      expect(result.error?.issues.map((issue) => issue.path)).toEqual([
        ['week', ...path],
      ]);
    },
  );

  it('rechaza una respuesta sin resultado de mantenimiento', () => {
    expect(
      agendaWeekResponseSchema.safeParse({
        week: { monday, byDate: {} },
      }).success,
    ).toBe(false);
  });

  it.each(['0000-01-01', '9999-12-31'])(
    'rechaza el lunes %s como error de validación, no como excepción',
    (outOfRangeMonday) => {
      const result = agendaWeekResponseSchema.safeParse({
        maintenanceStatus: 'succeeded',
        week: { monday: outOfRangeMonday, byDate: {} },
      });

      expect(result.success).toBe(false);
      expect(result.error?.issues.map((issue) => issue.path)).toEqual([
        ['week', 'monday'],
      ]);
    },
  );
});
