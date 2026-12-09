import { addDays, compareISODate, daysBetween } from '@/lib/dates';
import { money, roundMoney, sumMoney } from '@/lib/money';

import type { AgendaEntry } from './agenda-contracts';

export const UPCOMING_DAYS = 7;
export const PROJECTION_WEEKS = 4;

export const getUpcomingMovements = (
  pendingMovements: readonly AgendaEntry[],
  today: string,
) => {
  const start = addDays(today, 1);
  const end = addDays(today, UPCOMING_DAYS);

  const entries = pendingMovements
    .filter(({ date }) => date >= start && date <= end)
    .sort((a, b) => compareISODate(a.date, b.date));

  return { start, end, entries };
};

export type UpcomingMovementsData = ReturnType<typeof getUpcomingMovements>;

export const getFinancialProjection = (
  pendingMovements: readonly AgendaEntry[],
  today: string,
) => {
  const start = addDays(today, 1);
  const end = addDays(today, PROJECTION_WEEKS * UPCOMING_DAYS);

  const buckets = Array.from({ length: PROJECTION_WEEKS }, (_, index) => {
    const offset = index * UPCOMING_DAYS;

    return {
      start: addDays(start, offset),
      end: addDays(start, offset + UPCOMING_DAYS - 1),
      payable: money('0'),
      receivable: money('0'),
    };
  });

  for (const entry of pendingMovements) {
    if (entry.date < start || entry.date > end) continue;

    const index = Math.floor(daysBetween(start, entry.date) / UPCOMING_DAYS);

    const bucket = buckets[index];

    if (!bucket) continue;

    if (entry.type === 'Pago') {
      bucket.payable = bucket.payable.plus(entry.amount);
    } else {
      bucket.receivable = bucket.receivable.plus(entry.amount);
    }
  }

  return {
    start,
    end,
    payable: roundMoney(sumMoney(buckets, (bucket) => bucket.payable)).toFixed(
      2,
    ),
    receivable: roundMoney(
      sumMoney(buckets, (bucket) => bucket.receivable),
    ).toFixed(2),
    weeks: buckets.map((bucket) => ({
      start: bucket.start,
      end: bucket.end,
      payable: roundMoney(bucket.payable).toFixed(2),
      receivable: roundMoney(bucket.receivable).toFixed(2),
    })),
  };
};

export type FinancialProjectionData = ReturnType<typeof getFinancialProjection>;
