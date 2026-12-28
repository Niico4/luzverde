import { expect, it } from 'vitest';

import { formatWeeklyCalendarHeading } from './weekly-calendar-heading';

it.each([
  ['2026-12-07', '2026-12-13', '7–13 dic 2026'],
  ['2026-11-30', '2026-12-06', '30 nov – 6 dic 2026'],
  ['2026-12-28', '2027-01-03', '28 dic 2026 – 3 ene 2027'],
])(
  'formats the visible week %s–%s identically across runtimes',
  (start, end, label) => {
    expect(formatWeeklyCalendarHeading(start, end)).toBe(label);
  },
);
