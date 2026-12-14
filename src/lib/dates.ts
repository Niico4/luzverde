export const BUSINESS_TIME_ZONE = 'America/Bogota';

const dateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: BUSINESS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function todayInBogota(now: Date = new Date()): string {
  const parts = dateFormatter.formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '00';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function parseISODate(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new Error(`Invalid ISO date: ${value}`);
  return new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12),
  );
}

export function toISODate(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = parseISODate(value);
  return toISODate(date) === value;
}

export function addDays(value: string, days: number): string {
  const date = parseISODate(value);
  date.setUTCDate(date.getUTCDate() + days);
  return toISODate(date);
}

export function daysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0, 12)).getUTCDate();
}

export function addMonthsCalendar(value: string, months: number): string {
  const date = parseISODate(value);
  const targetMonth = date.getUTCMonth() + months;
  const year = date.getUTCFullYear() + Math.floor(targetMonth / 12);
  const monthIndex = ((targetMonth % 12) + 12) % 12;
  const day = Math.min(date.getUTCDate(), daysInMonth(year, monthIndex));
  return toISODate(new Date(Date.UTC(year, monthIndex, day, 12)));
}

export type RecurringFrequency = 'WEEKLY' | 'SEMIMONTHLY' | 'MONTHLY';

/** Calendar semi-monthly recurrence: 15th and last day, not 14-day intervals. */
export function nextOccurrence(
  from: string,
  frequency: RecurringFrequency,
): string {
  if (frequency === 'WEEKLY') return addDays(from, 7);
  if (frequency === 'MONTHLY') return addMonthsCalendar(from, 1);

  const date = parseISODate(from);
  const day = date.getUTCDate();
  const lastDay = daysInMonth(date.getUTCFullYear(), date.getUTCMonth());

  if (day < 15)
    return toISODate(
      new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 15, 12)),
    );
  if (day < lastDay) {
    return toISODate(
      new Date(
        Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), lastDay, 12),
      ),
    );
  }
  return toISODate(
    new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 15, 12)),
  );
}

export function daysBetween(from: string, to: string): number {
  const fromDate = parseISODate(from);
  const toDate = parseISODate(to);
  return Math.round((toDate.getTime() - fromDate.getTime()) / 86_400_000);
}

export function compareISODate(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function startOfMonth(value: string): string {
  const date = parseISODate(value);
  return toISODate(
    new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1, 12)),
  );
}

export function endOfMonth(value: string): string {
  const date = parseISODate(value);
  return toISODate(
    new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0, 12)),
  );
}

export function monthLabel(value: string): string {
  return new Intl.DateTimeFormat('es-CO', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parseISODate(startOfMonth(value)));
}

export function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function formatDateLong(value: string): string {
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
    .format(parseISODate(value))
    .replace('.', '');
}

export function formatDateCompact(value: string): string {
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  })
    .format(parseISODate(value))
    .replace('.', '');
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
