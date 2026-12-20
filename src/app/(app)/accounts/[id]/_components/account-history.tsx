import { Typography } from '@heroui/react';
import {
  IconArrowDownLeft,
  IconArrowRight,
  IconArrowUpRight,
  IconReceipt,
  IconRepeat,
} from '@tabler/icons-react';

import { IllustratedEmptyState } from '@/components/illustrated-empty-state';
import { formatDateLong } from '@/lib/dates';
import { formatCOPDecimal } from '@/lib/money';
import type { AccountDetail } from '@/modules/obligations/simple-accounts/queries';

interface AccountHistoryProps {
  payments: AccountDetail['payments'];
  reschedules: AccountDetail['reschedules'];
  receivable: boolean;
}

const formatHistoryDate = (value: string) =>
  new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    dateStyle: 'long',
  }).format(new Date(value));

const previousStateLabel = (state: string, receivable: boolean) => {
  switch (state) {
    case 'paid':
      return receivable ? 'Cobrada' : 'Pagada';
    case 'overdue':
      return 'Vencida';
    case 'rescheduled':
      return 'Reprogramada';
    case 'pending':
      return 'Pendiente';
    default:
      return state;
  }
};

export const AccountHistory = ({
  payments,
  reschedules,
  receivable,
}: AccountHistoryProps) => {
  const DirectionIcon = receivable ? IconArrowDownLeft : IconArrowUpRight;

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <section
        id="historial"
        tabIndex={-1}
        aria-labelledby="account-payment-history-heading"
        className="flex min-w-0 scroll-mt-24 flex-col gap-4 rounded-2xl border border-border bg-surface p-4 sm:p-5"
      >
        <header className="flex flex-wrap items-center justify-between gap-2">
          <Typography
            id="account-payment-history-heading"
            type="body"
            weight="semibold"
          >
            {receivable ? 'Historial de cobros' : 'Historial de pagos'}
          </Typography>

          <Typography type="body-xs" color="muted" className="tabular-nums">
            {payments.length}{' '}
            {payments.length === 1 ? 'movimiento' : 'movimientos'}
          </Typography>
        </header>

        {payments.length === 0 ? (
          <IllustratedEmptyState
            icon={IconReceipt}
            title={
              receivable
                ? 'Aún no hay cobros registrados'
                : 'Aún no hay pagos registrados'
            }
            description="Los movimientos que registres aparecerán en este historial."
          />
        ) : (
          <ul className="divide-y divide-border">
            {payments.map((payment) => (
              <li
                key={payment.id}
                id={`movimiento-${payment.id}`}
                className="flex min-w-0 items-center gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border text-muted">
                  <DirectionIcon
                    size={20}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <Typography type="body-sm" weight="medium">
                    {receivable ? 'Cobro registrado' : 'Pago registrado'}
                  </Typography>

                  <Typography
                    type="body-xs"
                    color="muted"
                    className="tabular-nums"
                  >
                    <time dateTime={payment.business_date}>
                      {formatDateLong(payment.business_date)}
                    </time>
                  </Typography>
                </div>

                <Typography
                  type="body-sm"
                  weight="semibold"
                  className="max-w-[45%] text-right wrap-anywhere tabular-nums"
                >
                  {formatCOPDecimal(payment.amount)}
                </Typography>
              </li>
            ))}
          </ul>
        )}

        {payments.length > 0 && (
          <Typography
            type="body-xs"
            color="muted"
            className="border-t border-border pt-3"
          >
            Los movimientos registrados no se pueden editar y conservan su fecha
            original.
          </Typography>
        )}
      </section>

      {reschedules.length > 0 && (
        <section
          aria-labelledby="account-reschedule-history-heading"
          className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-surface p-4 sm:p-5"
        >
          <header className="flex flex-wrap items-center justify-between gap-2">
            <Typography
              id="account-reschedule-history-heading"
              type="body"
              weight="semibold"
            >
              Historial de reprogramaciones
            </Typography>

            <Typography type="body-xs" color="muted" className="tabular-nums">
              {reschedules.length}{' '}
              {reschedules.length === 1 ? 'cambio' : 'cambios'}
            </Typography>
          </header>

          <ul className="divide-y divide-border">
            {reschedules.map((record) => (
              <li
                key={record.id}
                className="flex min-w-0 items-start gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border text-muted">
                  <IconRepeat size={20} strokeWidth={1.75} aria-hidden="true" />
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <Typography type="body-sm" weight="medium">
                    Vencimiento reprogramado
                  </Typography>

                  <div className="typography--body-sm flex flex-wrap items-center gap-1.5 tabular-nums">
                    <time
                      dateTime={record.previous_due_date}
                      className="text-muted"
                    >
                      {formatDateLong(record.previous_due_date)}
                    </time>

                    <IconArrowRight
                      size={15}
                      strokeWidth={1.75}
                      className="shrink-0 text-muted"
                      aria-hidden="true"
                    />

                    <time
                      dateTime={record.new_due_date}
                      className="font-medium text-foreground"
                    >
                      {formatDateLong(record.new_due_date)}
                    </time>
                  </div>

                  {record.reason && (
                    <Typography
                      type="body-sm"
                      color="muted"
                      className="wrap-break-word whitespace-pre-wrap"
                    >
                      {record.reason}
                    </Typography>
                  )}

                  <Typography
                    type="body-xs"
                    color="muted"
                    className="tabular-nums"
                  >
                    <time dateTime={record.created_at}>
                      {formatHistoryDate(record.created_at)}
                    </time>
                    {' · '}
                    Estado anterior:{' '}
                    {previousStateLabel(record.previous_state, receivable)}
                  </Typography>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
