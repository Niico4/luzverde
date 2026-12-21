import { z } from 'zod';

import { addDays, parseISODate } from '@/lib/dates';

import { maintenanceStatusSchema } from './maintenance-contracts';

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

export const agendaWeekSchema = z
  .object({
    monday: z.iso.date(),
    byDate: z.record(z.iso.date(), z.array(agendaEntrySchema)),
  })
  .superRefine(({ monday, byDate }, ctx) => {
    let sunday: string;

    try {
      sunday = addDays(monday, 6);
    } catch {
      ctx.addIssue({
        code: 'custom',
        path: ['monday'],
        message: 'La semana no es válida.',
      });

      return;
    }

    for (const [date, entries] of Object.entries(byDate)) {
      if (date < monday || date > sunday) {
        ctx.addIssue({
          code: 'custom',
          path: ['byDate', date],
          message: 'La fecha no pertenece a la semana.',
        });
      }

      entries.forEach((entry, index) => {
        if (entry.date !== date) {
          ctx.addIssue({
            code: 'custom',
            path: ['byDate', date, index, 'date'],
            message: 'La fecha del movimiento no coincide con su día.',
          });
        }
      });
    }
  });

export const agendaWeekResponseSchema = z.object({
  week: agendaWeekSchema,
  maintenanceStatus: maintenanceStatusSchema,
});

export type AgendaEntry = z.infer<typeof agendaEntrySchema>;
export type AgendaWeek = z.infer<typeof agendaWeekSchema>;

export type AgendaWeekResponse = z.infer<typeof agendaWeekResponseSchema>;

export const getAgendaMonday = (date: string): string => {
  const weekday = parseISODate(date).getUTCDay();

  return addDays(date, -((weekday + 6) % 7));
};

export const AGENDA_FIRST_MONDAY = getAgendaMonday('1001-01-01');
export const AGENDA_LAST_MONDAY = getAgendaMonday('9998-12-31');
