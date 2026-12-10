import { z } from 'zod';

import { addDays, parseISODate } from '@/lib/dates';

const agendaEntrySchema = z.object({
  id: z.string(),
  type: z.enum(['Pago', 'Cobro', 'Ingreso']),
  title: z.string(),
  date: z.iso.date(),
  amount: z.string(),
  href: z.string(),
  description: z.string(),
  overdue: z.boolean(),
});

export const agendaWeekSchema = z.object({
  monday: z.iso.date(),
  byDate: z.record(z.iso.date(), z.array(agendaEntrySchema)),
});

export type AgendaEntry = z.infer<typeof agendaEntrySchema>;
export type AgendaWeek = z.infer<typeof agendaWeekSchema>;

export const getAgendaMonday = (date: string): string => {
  const weekday = parseISODate(date).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
};
