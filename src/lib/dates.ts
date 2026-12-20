export const BUSINESS_TIME_ZONE = 'America/Bogota';

/**
 * Product dates are strict `YYYY-MM-DD` calendar dates. The database `date`
 * type and the UI date fields support four-digit years; `@internationalized/date`
 * normalizes year 0000 to 0001, so this module rejects year 0000 as well.
 *
 * Agenda navigation is intentionally narrower (1001-01-01..9998-12-31) because
 * it moves by whole weeks; that bound belongs to the agenda contract, not here.
 */
const MIN_SUPPORTED_YEAR = 1;
const MAX_SUPPORTED_YEAR = 9999;
const MS_PER_DAY = 86_400_000;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const dateFormatter = new Intl.DateTimeFormat('es-CO', {
  timeZone: BUSINESS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  numberingSystem: 'latn',
  calendar: 'gregory',
  era: 'short',
});

// Compare against a known AD instant instead of hardcoding the localized era
// label, which can change with ICU/locale data.
const AD_ERA = dateFormatter
  .formatToParts(new Date(Date.UTC(2000, 0, 1, 12)))
  .find((part) => part.type === 'era')?.value;

const monthFormatter = new Intl.DateTimeFormat('es-CO', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
  numberingSystem: 'latn',
  calendar: 'gregory',
});

const longDateFormatter = new Intl.DateTimeFormat('es-CO', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
  numberingSystem: 'latn',
  calendar: 'gregory',
});

const compactDateFormatter = new Intl.DateTimeFormat('es-CO', {
  day: '2-digit',
  month: 'short',
  timeZone: 'UTC',
  numberingSystem: 'latn',
  calendar: 'gregory',
});

const MONTH_LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

type ISODateParts = {
  year: number;
  month: number;
  day: number;
};

function isSupportedYear(year: number): boolean {
  return (
    Number.isInteger(year) &&
    year >= MIN_SUPPORTED_YEAR &&
    year <= MAX_SUPPORTED_YEAR
  );
}

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function daysInMonthUnchecked(year: number, monthIndex: number): number {
  const length = MONTH_LENGTHS[monthIndex];

  if (length === undefined) {
    throw new RangeError(`Month index out of range: ${monthIndex}`);
  }

  return monthIndex === 1 && isLeapYear(year) ? 29 : length;
}

function createUTCDate({ year, month, day }: ISODateParts): Date {
  const date = new Date(0);
  date.setUTCHours(12, 0, 0, 0);
  // setUTCFullYear avoids Date.UTC's 1900 offset for years 0000-0099.
  date.setUTCFullYear(year, month - 1, day);
  return date;
}

function readISODateParts(value: string): ISODateParts | null {
  const match = ISO_DATE_PATTERN.exec(value);

  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (!isSupportedYear(year) || month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonthUnchecked(year, month - 1)) return null;

  return { year, month, day };
}

function assertInteger(value: number, name: string): void {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${name} must be a safe integer`);
  }
}

export function todayInBogota(now: Date = new Date()): string {
  if (!Number.isFinite(now.getTime())) {
    throw new Error('Invalid date');
  }

  const parts = dateFormatter.formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  const year = Number(get('year'));

  // Validate the Bogotá-local year, not the UTC one: near New Year they differ.
  // The era check rejects year 0000 (1 BC), which Intl renders as "1" without
  // an era. The range check rejects 5-digit years, which padStart cannot fix.
  if (!isSupportedYear(year) || get('era') !== AD_ERA) {
    throw new RangeError(
      `Instant outside supported Bogotá dates (0001-01-01..9999-12-31): ${now.toISOString()}`,
    );
  }

  return `${String(year).padStart(4, '0')}-${get('month')}-${get('day')}`;
}

export function parseISODate(value: string): Date {
  const parts = readISODateParts(value);

  if (!parts) throw new Error(`Invalid ISO date: ${value}`);

  return createUTCDate(parts);
}

export function toISODate(date: Date): string {
  if (!Number.isFinite(date.getTime())) {
    throw new Error('Invalid date');
  }

  const year = date.getUTCFullYear();

  if (!isSupportedYear(year)) {
    throw new RangeError(`Date year out of supported range: ${year}`);
  }

  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${String(year).padStart(4, '0')}-${month}-${day}`;
}

export function isValidISODate(value: string): boolean {
  return readISODateParts(value) !== null;
}

export function addDays(value: string, days: number): string {
  assertInteger(days, 'days');

  const date = parseISODate(value);
  date.setUTCDate(date.getUTCDate() + days);
  return toISODate(date);
}

export function daysInMonth(year: number, monthIndex: number): number {
  if (!isSupportedYear(year)) {
    throw new RangeError(`Year out of supported range: ${year}`);
  }

  if (!Number.isInteger(monthIndex) || monthIndex < 0 || monthIndex > 11) {
    throw new RangeError(`Month index out of range: ${monthIndex}`);
  }

  return daysInMonthUnchecked(year, monthIndex);
}

export function addMonthsCalendar(value: string, months: number): string {
  assertInteger(months, 'months');

  const date = parseISODate(value);
  const targetMonth = date.getUTCMonth() + months;
  const year = date.getUTCFullYear() + Math.floor(targetMonth / 12);
  const monthIndex = ((targetMonth % 12) + 12) % 12;

  if (!isSupportedYear(year)) {
    throw new RangeError(`Date year out of supported range: ${year}`);
  }

  const day = Math.min(
    date.getUTCDate(),
    daysInMonthUnchecked(year, monthIndex),
  );

  return toISODate(createUTCDate({ year, month: monthIndex + 1, day }));
}

export type RecurringFrequency = 'WEEKLY' | 'SEMIMONTHLY' | 'MONTHLY';

/** Calendar semi-monthly recurrence: 15th and last day, not 14-day intervals. */
export function nextOccurrence(
  from: string,
  frequency: RecurringFrequency,
): string {
  switch (frequency) {
    case 'WEEKLY':
      return addDays(from, 7);
    case 'MONTHLY':
      return addMonthsCalendar(from, 1);
    case 'SEMIMONTHLY': {
      const date = parseISODate(from);
      const year = date.getUTCFullYear();
      const monthIndex = date.getUTCMonth();
      const day = date.getUTCDate();
      const lastDay = daysInMonthUnchecked(year, monthIndex);

      if (day < 15) {
        return toISODate(
          createUTCDate({ year, month: monthIndex + 1, day: 15 }),
        );
      }

      if (day < lastDay) {
        return toISODate(
          createUTCDate({ year, month: monthIndex + 1, day: lastDay }),
        );
      }

      return toISODate(createUTCDate({ year, month: monthIndex + 2, day: 15 }));
    }
    default:
      throw new Error(`Unsupported recurrence frequency: ${frequency}`);
  }
}

export function daysBetween(from: string, to: string): number {
  const fromDate = parseISODate(from);
  const toDate = parseISODate(to);
  return Math.round((toDate.getTime() - fromDate.getTime()) / MS_PER_DAY);
}

/**
 * Lexicographic comparison for validated, fixed-width `YYYY-MM-DD` values.
 * It intentionally does not parse, so it is safe inside sort comparators.
 */
export function compareISODate(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function startOfMonth(value: string): string {
  const date = parseISODate(value);
  return toISODate(
    createUTCDate({
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: 1,
    }),
  );
}

export function endOfMonth(value: string): string {
  const date = parseISODate(value);
  const year = date.getUTCFullYear();
  const monthIndex = date.getUTCMonth();
  return toISODate(
    createUTCDate({
      year,
      month: monthIndex + 1,
      day: daysInMonthUnchecked(year, monthIndex),
    }),
  );
}

export function monthLabel(value: string): string {
  const date = parseISODate(value);
  return monthFormatter.format(
    createUTCDate({
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: 1,
    }),
  );
}

export function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function formatDateLong(value: string): string {
  return longDateFormatter.format(parseISODate(value)).replaceAll('.', '');
}

export function formatDateCompact(value: string): string {
  return compactDateFormatter.format(parseISODate(value)).replaceAll('.', '');
}

export type DueTone = 'overdue' | 'today' | 'soon' | 'neutral' | 'paid';

export function dueDescriptor(dueDate: string, today: string, paid = false) {
  if (paid) return { label: 'Pagada', tone: 'paid' as DueTone, days: 0 };
  const days = daysBetween(today, dueDate);
  if (days < 0) {
    const late = Math.abs(days);
    return {
      label: late === 1 ? 'hace 1 día' : `hace ${late} días`,
      tone: 'overdue' as DueTone,
      days,
    };
  }
  if (days === 0) return { label: 'hoy', tone: 'today' as DueTone, days };
  if (days === 1) return { label: 'mañana', tone: 'soon' as DueTone, days };
  if (days <= 7)
    return { label: `en ${days} días`, tone: 'soon' as DueTone, days };
  return {
    label: formatDateCompact(dueDate),
    tone: 'neutral' as DueTone,
    days,
  };
}
