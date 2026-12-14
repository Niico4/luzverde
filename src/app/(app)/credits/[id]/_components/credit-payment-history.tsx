import { Typography } from '@heroui/react';
import { IconArrowUpRight, IconLock, IconReceipt } from '@tabler/icons-react';

import { IllustratedEmptyState } from '@/components/illustrated-empty-state';
import { formatDateLong } from '@/lib/dates';
import { formatCOPDecimal } from '@/lib/money';
import type { PaymentWithAccount } from '@/modules/finance/types';

interface CreditPaymentHistoryProps {
  payments: readonly PaymentWithAccount[];
}

export const CreditPaymentHistory = ({
  payments,
}: CreditPaymentHistoryProps) => {
  return (
    <section
      aria-labelledby="credit-payment-history-heading"
      className="@container flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-surface p-4 @min-[640px]:p-5"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <Typography id="credit-payment-history-heading" type="h2">
          Historial de pagos
        </Typography>

        <span className="typography--body-xs text-muted tabular-nums">
          {payments.length} {payments.length === 1 ? 'registro' : 'registros'}
        </span>
      </header>

      {payments.length === 0 ? (
        <IllustratedEmptyState
          icon={IconReceipt}
          title="Aún no hay pagos registrados"
          description="Los pagos y liquidaciones de este crédito aparecerán aquí."
          className="py-6"
        />
      ) : (
        <ul className="divide-y divide-border">
          {payments.map((payment) => {
            const isSettlement = payment.credit_id && !payment.installment_id;

            return (
              <li
                key={payment.id}
                id={`movimiento-${payment.id}`}
                className="flex min-w-0 scroll-mt-24 flex-col gap-2 py-3 first:pt-0 last:pb-0 @min-[480px]:flex-row @min-[480px]:items-center @min-[480px]:justify-between @min-[480px]:gap-4"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-background text-muted">
                    <IconArrowUpRight
                      size={20}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </div>

                  <div className="min-w-0 space-y-1">
                    <p className="typography--body-sm font-semibold wrap-break-word text-foreground">
                      {isSettlement
                        ? 'Liquidación del crédito'
                        : 'Pago de cuota'}
                    </p>

                    <p className="typography--body-xs text-muted tabular-nums">
                      <time dateTime={payment.business_date}>
                        {formatDateLong(payment.business_date)}
                      </time>
                    </p>
                  </div>
                </div>

                <p className="typography--body pl-13 font-semibold wrap-anywhere text-foreground tabular-nums @min-[480px]:pl-0 @min-[480px]:text-right">
                  {formatCOPDecimal(payment.amount)}
                </p>
              </li>
            );
          })}
        </ul>
      )}

      {payments.length > 0 && (
        <footer className="flex items-center justify-center gap-2 border-t border-border pt-4">
          <IconLock
            size={15}
            strokeWidth={1.75}
            className="shrink-0 text-muted"
            aria-hidden="true"
          />

          <p className="typography--body-xs text-muted">
            Los pagos registrados no se pueden editar.
          </p>
        </footer>
      )}
    </section>
  );
};
