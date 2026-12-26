import { addDays, daysBetween } from '@/lib/dates';

import {
  AGENDA_FIRST_MONDAY,
  AGENDA_LAST_MONDAY,
  type AgendaEntry,
  type AgendaWeek,
  getAgendaMonday,
} from './agenda-contracts';
import type { FinanceMetrics } from './metrics';
import type { FinanceOverviewRows } from './read-contracts';

type AgendaSnapshot = Pick<FinanceOverviewRows, 'installments' | 'incomes'> & {
  payments: (FinanceOverviewRows['payments'][number] & {
    installment_id?: string | null;
  })[];
  metrics: Pick<FinanceMetrics, 'upcomingObligations'>;
};

const getWeekDays = (monday: string) =>
  Array.from({ length: 7 }, (_, index) => addDays(monday, index));

function buildAgenda(snapshot: AgendaSnapshot, days: string[]) {
  const byDate = new Map<string, AgendaEntry[]>(days.map((day) => [day, []]));

  const overdue: AgendaEntry[] = [];
  const pendingMovements: AgendaEntry[] = [];

  function include(entry: AgendaEntry, isPending: boolean) {
    byDate.get(entry.date)?.push(entry);

    if (entry.overdue) overdue.push(entry);
    if (isPending) pendingMovements.push(entry);
  }

  for (const item of snapshot.metrics.upcomingObligations) {
    include(
      {
        id: item.id,
        type: item.direction === 'INFLOW' ? 'Cobro' : 'Pago',
        title: item.title,
        date: item.dueDate,
        amount: item.amount,
        href: item.href,
        overdue: item.state === 'overdue',
        description: item.installmentNumber
          ? `Cuota ${item.installmentNumber} de ${item.installmentCount}`
          : 'Saldo pendiente',
      },
      true,
    );
  }

  for (const income of snapshot.incomes) {
    const received = income.state === 'received';

    include(
      {
        id: income.id,
        type: 'Ingreso',
        title: income.title,
        amount: income.amount,
        date: received
          ? (income.received_business_date ?? income.scheduled_date)
          : income.scheduled_date,
        href: `/incomes/${income.id}`,
        description: received ? 'Recibido' : 'Por recibir',
        overdue: false,
      },
      income.state === 'pending',
    );
  }

  const creditByInstallment = new Map(
    snapshot.installments.map(({ id, credit_id }) => [id, credit_id]),
  );

  for (const payment of snapshot.payments) {
    if (!byDate.has(payment.business_date)) continue;

    const credit =
      payment.credit_id ??
      (payment.installment_id &&
        creditByInstallment.get(payment.installment_id));

    const href = payment.simple_account_id
      ? `/accounts/${payment.simple_account_id}`
      : credit
        ? `/credits/${credit}`
        : null;

    if (!href) continue;

    include(
      {
        id: payment.id,
        type: payment.account_type === 'ACCOUNT_RECEIVABLE' ? 'Cobro' : 'Pago',
        title: payment.account_title ?? payment.credit_title ?? 'Movimiento',
        date: payment.business_date,
        href: `${href}${payment.simple_account_id ? `?movement=${payment.id}` : ''}#movimiento-${payment.id}`,
        amount: payment.amount,
        description: 'Registrado',
        overdue: false,
      },
      false,
    );
  }

  overdue.sort((a, b) => a.date.localeCompare(b.date));

  return { byDate, overdue, pendingMovements };
}

export function weeklyAgenda(snapshot: AgendaSnapshot, selected: string) {
  const monday = getAgendaMonday(selected);
  const days = getWeekDays(monday);
  const { byDate, overdue } = buildAgenda(snapshot, days);

  return {
    monday,
    days,
    byDate,
    overdue,
  };
}

export const serializeAgendaWeek = ({
  monday,
  byDate,
}: Pick<ReturnType<typeof weeklyAgenda>, 'monday' | 'byDate'>): AgendaWeek => ({
  monday,
  byDate: Object.fromEntries(byDate),
});

export function getInitialAgendaWindow(
  snapshot: AgendaSnapshot,
  selected: string,
) {
  const monday = getAgendaMonday(selected);

  const firstOffset = Math.max(-14, daysBetween(monday, AGENDA_FIRST_MONDAY));
  const lastOffset = Math.min(14, daysBetween(monday, AGENDA_LAST_MONDAY));
  const ranges = [];

  for (let offset = firstOffset; offset <= lastOffset; offset += 7) {
    const weekMonday = addDays(monday, offset);
    ranges.push({ monday: weekMonday, days: getWeekDays(weekMonday) });
  }

  const { byDate, overdue, pendingMovements } = buildAgenda(
    snapshot,
    ranges.flatMap(({ days }) => days),
  );

  const weeks: AgendaWeek[] = ranges.map(({ monday, days }) => ({
    monday,
    byDate: Object.fromEntries(
      days.map((date) => [date, byDate.get(date) ?? []]),
    ),
  }));

  return { weeks, overdue, pendingMovements };
}
