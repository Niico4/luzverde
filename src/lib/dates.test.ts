import { describe, expect, it } from 'vitest';

import {
  addDays,
  addMonthsCalendar,
  compareISODate,
  daysBetween,
  dueDescriptor,
  endOfMonth,
  isValidISODate,
  nextOccurrence,
  startOfMonth,
  todayInBogota,
} from './dates';

describe('business dates', () => {
  it('uses America/Bogota for the business date', () => {
    expect(todayInBogota(new Date('2026-12-08T02:00:00.000Z'))).toBe(
      '2026-12-07',
    );
    expect(todayInBogota(new Date('2026-12-07T15:00:00.000Z'))).toBe(
      '2026-12-07',
    );
    expect(todayInBogota(new Date('2026-12-08T05:00:00.000Z'))).toBe(
      '2026-12-08',
    );
  });

  it('adds calendar months clamping to the last day', () => {
    expect(addMonthsCalendar('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonthsCalendar('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonthsCalendar('2026-03-31', 1)).toBe('2026-04-30');
    expect(addMonthsCalendar('2026-12-15', 1)).toBe('2027-01-15');
  });

  it('handles month boundaries', () => {
    expect(startOfMonth('2026-12-07')).toBe('2026-12-01');
    expect(endOfMonth('2026-02-10')).toBe('2026-02-28');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysBetween('2026-12-07', '2026-12-10')).toBe(3);
  });

  it('validates real ISO dates', () => {
    expect(isValidISODate('2026-02-28')).toBe(true);
    expect(isValidISODate('2026-02-30')).toBe(false);
    expect(isValidISODate('07/12/2026')).toBe(false);
  });
});

describe('semi-monthly recurrence', () => {
  it('uses the 15th and last day of the calendar month', () => {
    expect(nextOccurrence('2026-12-01', 'SEMIMONTHLY')).toBe('2026-12-15');
    expect(nextOccurrence('2026-12-10', 'SEMIMONTHLY')).toBe('2026-12-15');
    expect(nextOccurrence('2026-12-15', 'SEMIMONTHLY')).toBe('2026-12-31');
    expect(nextOccurrence('2026-12-31', 'SEMIMONTHLY')).toBe('2027-01-15');
    expect(nextOccurrence('2026-02-15', 'SEMIMONTHLY')).toBe('2026-02-28');
  });

  it('supports monthly and weekly recurrences', () => {
    expect(nextOccurrence('2026-01-31', 'MONTHLY')).toBe('2026-02-28');
    expect(nextOccurrence('2026-12-07', 'WEEKLY')).toBe('2026-12-14');
  });
});

describe('due descriptors', () => {
  it('describes overdue, today, soon and neutral dates', () => {
    expect(dueDescriptor('2026-12-05', '2026-12-07')).toMatchObject({
      tone: 'overdue',
      days: -2,
    });
    expect(dueDescriptor('2026-12-07', '2026-12-07')).toMatchObject({
      tone: 'today',
      days: 0,
    });
    expect(dueDescriptor('2026-12-08', '2026-12-07')).toMatchObject({
      tone: 'soon',
      label: 'mañana',
    });
    expect(dueDescriptor('2026-12-12', '2026-12-07')).toMatchObject({
      tone: 'soon',
    });
    expect(dueDescriptor('2027-01-15', '2026-12-07').tone).toBe('neutral');
  });

  it('compares ISO dates lexicographically', () => {
    expect(compareISODate('2026-01-01', '2026-01-02')).toBe(-1);
    expect(compareISODate('2026-01-02', '2026-01-02')).toBe(0);
  });
});
