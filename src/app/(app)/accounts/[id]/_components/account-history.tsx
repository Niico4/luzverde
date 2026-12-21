import type { UrlObject } from 'node:url';
import { Typography } from '@heroui/react';
import {
  IconArrowDownLeft,
  IconArrowRight,
  IconArrowUpRight,
  IconReceipt,
  IconRepeat,
} from '@tabler/icons-react';
import Link from 'next/link';

import { IllustratedEmptyState } from '@/components/illustrated-empty-state';
import { BUSINESS_TIME_ZONE, formatDateLong } from '@/lib/dates';
import { formatCOPDecimal } from '@/lib/money';
import { accountHistoryLastPage } from '@/modules/obligations/simple-accounts/history-pagination';
import type { AccountDetail } from '@/modules/obligations/simple-accounts/queries';

interface AccountHistoryProps {
  accountId: string;
  payments: AccountDetail['payments'];
  reschedules: AccountDetail['reschedules'];
  receivable: boolean;
}

const formatHistoryDate = (value: string) =>
  new Intl.DateTimeFormat('es-CO', {
    timeZone: BUSINESS_TIME_ZONE,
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

function HistoryPagination({
  label,
  page,
  total,
  href,
}: {
  label: string;
  page: number;
  total: number;
  href: (page: number) => UrlObject;
}) {
  const lastPage = accountHistoryLastPage(total);
  if (lastPage === 1) return null;

  return (
    <nav
      aria-label={label}
      className="flex flex-wrap items-center justify-between gap-2"
    >
      {page > 1 && (
        <Link
          className="button button--outline button--sm min-h-11"
          rel="prev"
          href={href(page - 1)}
          prefetch={false}
        >
          Anterior
        </Link>
      )}
      <Typography type="body-sm" color="muted">
        Página {page} de {lastPage}
      </Typography>
      {page < lastPage && (
        <Link
          className="button button--outline button--sm min-h-11"
          rel="next"
          href={href(page + 1)}
          prefetch={false}
        >
          Siguiente
        </Link>
      )}
    </nav>
  );
}

export const AccountHistory = ({
  accountId,
  payments,
  reschedules,
  receivable,
}: AccountHistoryProps) => {
  const DirectionIcon = receivable ? IconArrowDownLeft : IconArrowUpRight;
  const historyHref = (
    paymentsPage: number,
    reschedulesPage: number,
    anchor: string,
  ): UrlObject => ({
    pathname: `/accounts/${accountId}`,
    query: {
      ...(paymentsPage > 1 && { paymentsPage }),
      ...(reschedulesPage > 1 && { reschedulesPage }),
    },
    hash: anchor,
  });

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
            {payments.total}{' '}
            {payments.total === 1 ? 'movimiento' : 'movimientos'}
            {payments.rows.length < payments.total &&
              ` · ${payments.rows.length} en esta página`}
          </Typography>
        </header>

        {payments.total === 0 ? (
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
            {payments.rows.map((payment) => (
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

        <HistoryPagination
          label={receivable ? 'Paginación de cobros' : 'Paginación de pagos'}
          page={payments.page}
          total={payments.total}
          href={(page) => historyHref(page, reschedules.page, 'historial')}
        />

        {payments.total > 0 && (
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

      {reschedules.total > 0 && (
        <section
          id="reprogramaciones"
          aria-labelledby="account-reschedule-history-heading"
          className="flex min-w-0 scroll-mt-24 flex-col gap-4 rounded-2xl border border-border bg-surface p-4 sm:p-5"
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
              {reschedules.total}{' '}
              {reschedules.total === 1 ? 'cambio' : 'cambios'}
              {reschedules.rows.length < reschedules.total &&
                ` · ${reschedules.rows.length} en esta página`}
            </Typography>
          </header>

          <ul className="divide-y divide-border">
            {reschedules.rows.map((record) => (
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
          <HistoryPagination
            label="Paginación de reprogramaciones"
            page={reschedules.page}
            total={reschedules.total}
            href={(page) =>
              historyHref(payments.page, page, 'reprogramaciones')
            }
          />
        </section>
      )}
    </div>
  );
};
