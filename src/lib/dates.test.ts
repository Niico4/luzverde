import { describe, expect, it } from 'vitest';

import {
  addDays,
  addMonthsCalendar,
  BUSINESS_TIME_ZONE,
  capitalise,
  compareISODate,
  daysBetween,
  daysInMonth,
  dueDescriptor,
  endOfMonth,
  formatDateCompact,
  formatDateLong,
  isValidISODate,
  monthLabel,
  nextOccurrence,
  parseISODate,
  type RecurringFrequency,
  startOfMonth,
  todayInBogota,
  toISODate,
} from './dates';

describe('business time zone', () => {
  it('uses America/Bogota', () => {
    expect(BUSINESS_TIME_ZONE).toBe('America/Bogota');
  });

  it.each([
    ['2026-12-08T02:00:00.000Z', '2026-12-07'],
    ['2026-12-07T15:00:00.000Z', '2026-12-07'],
    ['2026-12-08T04:59:59.999Z', '2026-12-07'],
    ['2026-12-08T05:00:00.000Z', '2026-12-08'],
    ['2026-12-31T04:59:59.999Z', '2026-12-30'],
    ['2026-12-31T05:00:00.000Z', '2026-12-31'],
    ['2027-01-01T04:59:59.999Z', '2026-12-31'],
    ['2027-01-01T05:00:00.000Z', '2027-01-01'],
    ['2026-03-01T04:59:59.999Z', '2026-02-28'],
    ['2026-03-01T05:00:00.000Z', '2026-03-01'],
    ['2028-03-01T04:59:59.999Z', '2028-02-29'],
    ['2028-03-01T05:00:00.000Z', '2028-03-01'],
  ])('maps %s to the Bogotá date %s', (instant, expected) => {
    expect(todayInBogota(new Date(instant))).toBe(expected);
  });

  it.each([
    ['0001-01-01T04:56:16.000Z', '0001-01-01'],
    ['0001-01-01T05:00:00.000Z', '0001-01-01'],
    ['0099-12-31T05:00:00.000Z', '0099-12-31'],
    ['+010000-01-01T04:59:59.999Z', '9999-12-31'],
  ])('accepts the boundary instant %s as %s', (instant, expected) => {
    expect(todayInBogota(new Date(instant))).toBe(expected);
  });

  it.each([
    '0000-06-01T12:00:00.000Z',
    '0000-12-31T23:00:00.000Z',
    '0001-01-01T04:56:15.999Z',
    '+010000-01-01T05:00:00.000Z',
    '+010000-06-01T12:00:00.000Z',
  ])('rejects the out-of-range instant %s', (instant) => {
    expect(() => todayInBogota(new Date(instant))).toThrow(RangeError);
  });

  it('rejects an invalid Date', () => {
    expect(() => todayInBogota(new Date(Number.NaN))).toThrow();
  });
});

describe('ISO date validation', () => {
  it.each([
    '0001-01-01',
    '0099-12-31',
    '0100-01-01',
    '1900-02-28',
    '2000-02-29',
    '2024-02-29',
    '2026-12-31',
    '9999-12-31',
  ])('round-trips %s', (value) => {
    expect(toISODate(parseISODate(value))).toBe(value);
  });

  it.each([
    '2026-02-29',
    '2026-02-30',
    '2026-02-31',
    '2026-04-31',
    '2026-06-31',
    '2026-09-31',
    '2026-11-31',
    '2026-13-01',
    '2026-00-01',
    '2026-01-00',
    '0000-01-01',
    '2026-1-01',
    '26-01-01',
    '2026/01/01',
    '2026-01-01T00:00:00Z',
    '10000-01-01',
    '',
  ])('rejects the impossible date %s', (value) => {
    expect(() => parseISODate(value)).toThrow();
    expect(isValidISODate(value)).toBe(false);
  });

  it('accepts February 29 only in leap years', () => {
    expect(isValidISODate('2024-02-29')).toBe(true);
    expect(isValidISODate('2028-02-29')).toBe(true);
    expect(isValidISODate('2026-02-29')).toBe(false);
    expect(isValidISODate('1900-02-29')).toBe(false);
    expect(isValidISODate('2000-02-29')).toBe(true);
  });

  it('never throws from isValidISODate', () => {
    for (const value of ['', 'invalid', '2026-02-30', '0000-01-01']) {
      expect(() => isValidISODate(value)).not.toThrow();
    }
  });

  it('rejects Invalid Date and unsupported years in toISODate', () => {
    expect(() => toISODate(new Date(Number.NaN))).toThrow();
    expect(() => toISODate(new Date(Date.UTC(10000, 0, 1, 12)))).toThrow();

    const yearZero = new Date(0);
    yearZero.setUTCHours(12, 0, 0, 0);
    yearZero.setUTCFullYear(0, 0, 1);

    expect(() => toISODate(yearZero)).toThrow();
  });
});

describe('calendar arithmetic', () => {
  it.each([
    ['2028-02-28', 1, '2028-02-29'],
    ['2028-02-29', 1, '2028-03-01'],
    ['2026-02-28', 1, '2026-03-01'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2027-01-01', -1, '2026-12-31'],
    ['2026-12-31', 0, '2026-12-31'],
    ['0001-01-01', 1, '0001-01-02'],
    ['0099-12-31', 1, '0100-01-01'],
    ['9999-12-31', -1, '9999-12-30'],
  ])('adds calendar days to %s', (value, days, expected) => {
    expect(addDays(value, days)).toBe(expected);
  });

  it.each([1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects the non-integer day count %s',
    (days) => {
      expect(() => addDays('2026-01-01', days)).toThrow();
    },
  );

  it('rejects day overflow outside the supported years', () => {
    expect(() => addDays('9999-12-31', 1)).toThrow();
    expect(() => addDays('0001-01-01', -1)).toThrow();
  });

  it.each([
    [2026, 0, 31],
    [2026, 1, 28],
    [2028, 1, 29],
    [1900, 1, 28],
    [2000, 1, 29],
    [2026, 3, 30],
    [2026, 11, 31],
  ])(
    'returns the month length for year %i, month index %i',
    (year, month, expected) => {
      expect(daysInMonth(year, month)).toBe(expected);
    },
  );

  it.each([
    [0, 0],
    [10000, 0],
    [2026.5, 0],
    [Number.NaN, 0],
    [2026, -1],
    [2026, 12],
    [2026, 1.5],
    [2026, Number.NaN],
  ])('rejects daysInMonth(%s, %s)', (year, month) => {
    expect(() => daysInMonth(year, month)).toThrow();
  });

  it.each([
    ['2026-01-31', 1, '2026-02-28'],
    ['2024-01-31', 1, '2024-02-29'],
    ['2026-03-31', 1, '2026-04-30'],
    ['2026-05-31', 1, '2026-06-30'],
    ['2026-12-15', 1, '2027-01-15'],
    ['2026-01-15', -1, '2025-12-15'],
    ['2026-03-31', -1, '2026-02-28'],
    ['2028-02-29', 12, '2029-02-28'],
    ['2028-02-29', -12, '2027-02-28'],
    ['2026-01-31', 12, '2027-01-31'],
    ['2026-01-31', 0, '2026-01-31'],
    ['0001-01-31', 1, '0001-02-28'],
    ['9999-12-31', 0, '9999-12-31'],
  ])('adds calendar months to %s', (value, months, expected) => {
    expect(addMonthsCalendar(value, months)).toBe(expected);
  });

  it.each([1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects the non-integer month count %s',
    (months) => {
      expect(() => addMonthsCalendar('2026-01-01', months)).toThrow();
    },
  );

  it('rejects month overflow and invalid input dates', () => {
    expect(() => addMonthsCalendar('9999-12-31', 1)).toThrow();
    expect(() => addMonthsCalendar('0001-01-01', -1)).toThrow();
    expect(() => addMonthsCalendar('2026-02-30', 1)).toThrow();
  });

  it.each([
    ['2026-12-07', '2026-12-01', '2026-12-31'],
    ['2028-02-29', '2028-02-01', '2028-02-29'],
    ['2026-02-10', '2026-02-01', '2026-02-28'],
    ['2026-04-15', '2026-04-01', '2026-04-30'],
    ['0001-01-01', '0001-01-01', '0001-01-31'],
    ['9999-12-15', '9999-12-01', '9999-12-31'],
  ])('computes month limits for %s', (value, start, end) => {
    expect(startOfMonth(value)).toBe(start);
    expect(endOfMonth(value)).toBe(end);
  });

  it('rejects invalid month limit input', () => {
    expect(() => startOfMonth('2026-02-30')).toThrow();
    expect(() => endOfMonth('2026-13-01')).toThrow();
  });

  it('keeps addDays and daysBetween consistent', () => {
    for (const value of ['2026-06-15', '2028-02-29', '2026-12-31']) {
      for (const offset of [-365, -31, -1, 0, 1, 31, 365]) {
        expect(daysBetween(value, addDays(value, offset))).toBe(offset);
      }
    }
  });

  it('counts calendar days across leap years and year boundaries', () => {
    expect(daysBetween('2026-12-07', '2026-12-10')).toBe(3);
    expect(daysBetween('2026-12-10', '2026-12-07')).toBe(-3);
    expect(daysBetween('2026-12-07', '2026-12-07')).toBe(0);
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2);
    expect(daysBetween('2026-02-28', '2026-03-01')).toBe(1);
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
  });

  it('rejects invalid daysBetween input', () => {
    expect(() => daysBetween('2026-02-30', '2026-03-01')).toThrow();
    expect(() => daysBetween('2026-03-01', '2026-02-30')).toThrow();
  });

  it('compares fixed-width ISO dates lexicographically', () => {
    expect(compareISODate('0001-01-01', '0099-12-31')).toBe(-1);
    expect(compareISODate('2026-01-01', '2026-01-02')).toBe(-1);
    expect(compareISODate('2026-01-02', '2026-01-02')).toBe(0);
    expect(compareISODate('2028-02-29', '2028-03-01')).toBe(-1);
    expect(compareISODate('9999-12-31', '1000-01-01')).toBe(1);
  });

  it('preserves the original monthly anchor', () => {
    expect(addMonthsCalendar('2026-01-31', 2)).toBe('2026-03-31');

    expect(addMonthsCalendar(addMonthsCalendar('2026-01-31', 1), 1)).toBe(
      '2026-03-28',
    );
  });

  it('rejects extreme calendar offsets', () => {
    expect(() => addDays('2026-01-01', Number.MAX_SAFE_INTEGER)).toThrow();

    expect(() => addDays('2026-01-01', -Number.MAX_SAFE_INTEGER)).toThrow();

    expect(() =>
      addMonthsCalendar('2026-01-01', Number.MAX_SAFE_INTEGER),
    ).toThrow();
  });
});

describe('recurrences', () => {
  it.each([
    ['2026-12-31', '2027-01-07'],
    ['2028-02-28', '2028-03-06'],
    ['2026-02-28', '2026-03-07'],
  ])('advances weekly from %s', (from, expected) => {
    expect(nextOccurrence(from, 'WEEKLY')).toBe(expected);
  });

  it.each([
    ['2026-12-01', '2026-12-15'],
    ['2026-12-14', '2026-12-15'],
    ['2026-12-15', '2026-12-31'],
    ['2026-12-16', '2026-12-31'],
    ['2026-12-31', '2027-01-15'],
    ['2026-02-15', '2026-02-28'],
    ['2028-02-15', '2028-02-29'],
    ['2026-02-28', '2026-03-15'],
    ['2028-02-29', '2028-03-15'],
    ['2026-04-30', '2026-05-15'],
    ['2026-01-31', '2026-02-15'],
    ['2026-06-15', '2026-06-30'],
    ['2026-06-30', '2026-07-15'],
  ])('advances semi-monthly from %s', (from, expected) => {
    expect(nextOccurrence(from, 'SEMIMONTHLY')).toBe(expected);
  });

  it.each([
    ['2026-01-31', '2026-02-28'],
    ['2024-01-31', '2024-02-29'],
    ['2026-12-15', '2027-01-15'],
    ['2026-03-31', '2026-04-30'],
    ['2028-02-29', '2028-03-29'],
  ])('advances monthly from %s', (from, expected) => {
    expect(nextOccurrence(from, 'MONTHLY')).toBe(expected);
  });

  it('rejects invalid dates and frequencies', () => {
    expect(() => nextOccurrence('2026-02-30', 'WEEKLY')).toThrow();
    expect(() =>
      nextOccurrence('2026-01-01', 'DAILY' as RecurringFrequency),
    ).toThrow();
  });

  it('rejects recurrence overflow outside the supported years', () => {
    expect(() => nextOccurrence('9999-12-31', 'WEEKLY')).toThrow();
    expect(() => nextOccurrence('9999-12-31', 'MONTHLY')).toThrow();
    expect(() => nextOccurrence('9999-12-31', 'SEMIMONTHLY')).toThrow();
  });
});

describe('presentation', () => {
  it('formats month labels in Spanish', () => {
    expect(monthLabel('2026-12-07')).toBe('diciembre de 2026');
    expect(monthLabel('2027-01-01')).toBe('enero de 2027');
    expect(capitalise(monthLabel('2026-12-07'))).toBe('Diciembre de 2026');
  });

  it('formats long and compact dates without abbreviation periods', () => {
    expect(formatDateLong('2026-03-30')).toBe('30 de mar de 2026');
    expect(formatDateLong('2026-09-09')).toBe('09 de sept de 2026');
    expect(formatDateCompact('2026-03-30')).toBe('30 de mar');
    expect(formatDateCompact('2026-09-09')).toBe('9 de sept');

    for (const value of ['2026-03-30', '2026-09-09']) {
      expect(formatDateLong(value)).not.toContain('.');
      expect(formatDateCompact(value)).not.toContain('.');
    }
  });

  it('capitalises only the first character', () => {
    expect(capitalise('diciembre')).toBe('Diciembre');
    expect(capitalise('')).toBe('');
    expect(capitalise('ÁRBOL')).toBe('ÁRBOL');
  });

  it('formats supported boundary years', () => {
    for (const value of ['0001-01-01', '0099-12-31', '9999-12-31']) {
      expect(() => monthLabel(value)).not.toThrow();
      expect(() => formatDateLong(value)).not.toThrow();
      expect(() => formatDateCompact(value)).not.toThrow();
    }
  });
});

describe('due descriptors', () => {
  it('describes overdue, today, soon and neutral dates', () => {
    expect(dueDescriptor('2026-12-05', '2026-12-07')).toMatchObject({
      label: 'hace 2 días',
      tone: 'overdue',
      days: -2,
    });
    expect(dueDescriptor('2026-12-06', '2026-12-07')).toMatchObject({
      label: 'hace 1 día',
      tone: 'overdue',
      days: -1,
    });
    expect(dueDescriptor('2026-12-07', '2026-12-07')).toMatchObject({
      label: 'hoy',
      tone: 'today',
      days: 0,
    });
    expect(dueDescriptor('2026-12-08', '2026-12-07')).toMatchObject({
      label: 'mañana',
      tone: 'soon',
      days: 1,
    });
    expect(dueDescriptor('2026-12-12', '2026-12-07')).toMatchObject({
      label: 'en 5 días',
      tone: 'soon',
      days: 5,
    });
  });

  it('uses the compact date after seven days', () => {
    expect(dueDescriptor('2026-12-15', '2026-12-07')).toMatchObject({
      label: formatDateCompact('2026-12-15'),
      tone: 'neutral',
      days: 8,
    });
  });

  it('preserves the paid label and tone', () => {
    expect(dueDescriptor('2026-12-07', '2026-12-07', true)).toMatchObject({
      label: 'Pagada',
      tone: 'paid',
      days: 0,
    });
  });

  it('handles month and year boundaries', () => {
    expect(dueDescriptor('2027-01-02', '2026-12-31')).toMatchObject({
      label: 'en 2 días',
      tone: 'soon',
      days: 2,
    });
  });

  it('rejects invalid dates unless the obligation is already paid', () => {
    expect(() => dueDescriptor('2026-02-30', '2026-02-28')).toThrow();
    expect(dueDescriptor('2026-02-30', '2026-02-28', true)).toMatchObject({
      tone: 'paid',
    });
  });
});
