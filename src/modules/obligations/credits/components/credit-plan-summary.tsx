import { Button, Skeleton, Typography } from '@heroui/react';
import {
  IconCalculator,
  IconInfoCircle,
  IconListCheck,
  IconRefresh,
} from '@tabler/icons-react';

import { IllustratedEmptyState } from '@/components/illustrated-empty-state';
import { addMonthsCalendar, formatDateLong } from '@/lib/dates';
import { formatCOPDecimal } from '@/lib/money';

import type { CreditPreviewState } from '../hooks/use-credit-preview';
import type { CreditMode } from './credit-mode-selector';

interface CreditPlanSummaryProps {
  mode: CreditMode;
  preview: CreditPreviewState;
  installmentCount: string;
  firstDueDate: string;
  historicalPaidInstallments: number;
  onRetry: () => void;
}

export const CreditPlanSummary = ({
  mode,
  preview,
  installmentCount,
  firstDueDate,
  historicalPaidInstallments,
  onRetry,
}: CreditPlanSummaryProps) => {
  const isKnown = mode === 'KNOWN';
  const SummaryIcon = isKnown ? IconListCheck : IconCalculator;

  const lastDueDate =
    preview.status === 'ready'
      ? addMonthsCalendar(firstDueDate, Number(installmentCount) - 1)
      : null;

  return (
    <section
      aria-labelledby="credit-plan-summary-heading"
      aria-busy={preview.status === 'loading'}
      className="flex min-h-96 min-w-0 flex-col gap-4 rounded-2xl border border-border bg-surface p-4 sm:p-5"
    >
      <header className="flex items-center gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
          <SummaryIcon size={21} strokeWidth={1.75} aria-hidden="true" />
        </div>

        <div className="min-w-0 space-y-1">
          <Typography id="credit-plan-summary-heading" type="h2">
            Resumen del crédito
          </Typography>

          <Typography type="body-xs" color="muted">
            {isKnown ? 'Plan de cuotas conocidas' : 'Simulación financiera'}
          </Typography>
        </div>
      </header>

      {preview.status === 'idle' && (
        <div className="flex flex-1 items-center justify-center">
          <IllustratedEmptyState
            icon={SummaryIcon}
            title="Tu plan de cuotas"
            description="Completa las condiciones del crédito para conocer tus próximas cuotas."
            className="py-6"
          />
        </div>
      )}

      {preview.status === 'loading' && (
        <div role="status" className="space-y-4">
          <span className="sr-only">Generando plan de cuotas</span>

          <div className="space-y-2">
            <Skeleton className="h-3 w-36 rounded-md" />
            <Skeleton className="h-9 w-44 max-w-full rounded-lg" />
          </div>

          <div className="space-y-4 border-t border-border pt-4">
            {(isKnown
              ? ['installments', 'lastDueDate']
              : ['interest', 'installments', 'lastDueDate']
            ).map((key) => (
              <div
                key={key}
                className="flex items-center justify-between gap-3"
              >
                <Skeleton className="h-3 w-24 rounded-md" />
                <Skeleton className="h-4 w-20 rounded-md" />
              </div>
            ))}
          </div>

          <div className="space-y-2 border-t border-border pt-4">
            <Skeleton className="h-3 w-32 rounded-md" />
            <Skeleton className="h-7 w-40 rounded-lg" />
          </div>

          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      )}

      {preview.status === 'error' && (
        <div
          role="alert"
          className="flex flex-1 flex-col items-center justify-center gap-3 py-6 text-center"
        >
          <IconInfoCircle
            size={32}
            strokeWidth={1.5}
            className="text-amber-600"
            aria-hidden="true"
          />

          <Typography type="body-sm" weight="semibold">
            No pudimos generar el plan
          </Typography>

          <Typography type="body-xs" color="muted">
            {preview.message}
          </Typography>

          <Button type="button" variant="outline" size="sm" onPress={onRetry}>
            <IconRefresh size={15} aria-hidden="true" />
            Volver a intentar
          </Button>
        </div>
      )}

      {preview.status === 'ready' && (
        <div aria-live="polite" className="min-w-0 space-y-4">
          <div className="space-y-1.5">
            <Typography type="body-sm" color="muted">
              {isKnown ? 'Cuota mensual' : 'Cuota mensual estimada'}
            </Typography>

            <p className="typography--h1 font-semibold wrap-anywhere text-foreground tabular-nums">
              {formatCOPDecimal(preview.plan.installmentAmount)}
            </p>
          </div>

          <dl className="space-y-3 border-t border-border pt-4">
            {preview.plan.interest !== null && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <dt className="typography--body-sm text-muted">
                  Intereses totales
                </dt>

                <dd className="typography--body-sm font-medium text-foreground tabular-nums">
                  {formatCOPDecimal(preview.plan.interest)}
                </dd>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <dt className="typography--body-sm text-muted">
                Cuotas mensuales
              </dt>

              <dd className="typography--body-sm font-medium text-foreground tabular-nums">
                {installmentCount}
              </dd>
            </div>

            {lastDueDate && (
              <div className="space-y-1">
                <dt className="typography--body-sm text-muted">
                  Último vencimiento
                </dt>

                <dd className="typography--body-sm font-medium text-foreground tabular-nums">
                  <time dateTime={lastDueDate}>
                    {formatDateLong(lastDueDate)}
                  </time>
                </dd>
              </div>
            )}
          </dl>

          <div className="space-y-1.5 border-t border-border pt-4">
            <Typography type="body-sm" color="muted">
              {isKnown ? 'Total comprometido' : 'Total a pagar según el plan'}
            </Typography>

            <p className="typography--h3 font-semibold wrap-anywhere text-foreground tabular-nums">
              {formatCOPDecimal(preview.plan.total)}
            </p>

            {historicalPaidInstallments > 0 && (
              <Typography type="body-xs" color="muted">
                Incluye las cuotas que ya has pagado.
              </Typography>
            )}
          </div>

          <div className="flex items-start gap-2 rounded-xl bg-background p-3">
            <IconInfoCircle
              size={16}
              strokeWidth={1.75}
              className="mt-0.5 shrink-0 text-muted"
              aria-hidden="true"
            />

            <Typography type="body-xs" color="muted">
              {isKnown
                ? 'El plan se genera a partir del importe de las cuotas que proporcionaste.'
                : 'La última cuota puede variar por redondeo. No incluye seguros ni comisiones.'}
            </Typography>
          </div>
        </div>
      )}
    </section>
  );
};
