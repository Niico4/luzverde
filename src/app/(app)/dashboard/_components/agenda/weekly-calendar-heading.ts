import { parseISODate } from '@/lib/dates';

const formatter = new Intl.DateTimeFormat('es-u-fw-mon', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
  calendar: 'gregory',
  numberingSystem: 'latn',
});

export function formatWeeklyCalendarHeading(start: string, end: string) {
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  return formatter
    .formatRange(parseISODate(start), parseISODate(end))
    .replace(/[\u00a0\u2000-\u200a\u202f]/gu, ' ')
    .replace(/\s*–\s*/u, sameMonth ? '–' : ' – ');
}
