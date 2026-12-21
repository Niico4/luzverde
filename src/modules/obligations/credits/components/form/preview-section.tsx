import { Button, Skeleton, Typography } from '@heroui/react';
import {
  IconCalculator,
  IconInfoCircle,
  IconRefresh,
} from '@tabler/icons-react';

import { IllustratedEmptyState } from '@/components/illustrated-empty-state';
import { addMonthsCalendar, formatDateLong, isValidISODate } from '@/lib/dates';
import { formatCOPDecimal } from '@/lib/money';

import { ObligationPreviewSection } from '../../../components/preview-section';
import type { CreditPreviewState } from '../../hooks/use-credit-preview';
import type { CreditMode } from './type-section';

interface CreditPlanSummaryProps {
  title: string;
  creditorName: string;
  mode: CreditMode;
  preview: CreditPreviewState;
  installmentCount: string;
  firstDueDate: string;
  historicalPaidInstallments: number;
  onRetry: () => void;
}

export const CreditPlanSummary = ({
  title,
  creditorName,
  mode,
  preview,
  installmentCount,
  firstDueDate,
  historicalPaidInstallments,
  onRetry,
}: CreditPlanSummaryProps) => {
  const isKnown = mode === 'KNOWN';
  const hasHistoricalPayments = historicalPaidInstallments > 0;
  const ready = preview.status === 'ready';

  const lastDueDate =
    ready &&
    isValidISODate(firstDueDate) &&
    Number.isInteger(Number(installmentCount)) &&
    Number(installmentCount) > 0
      ? addMonthsCalendar(firstDueDate, Number(installmentCount) - 1)
      : null;

  const details = ready
    ? [
        {
          label: 'Número de cuotas',
          value: `${installmentCount} cuotas`,
        },
        {
          label: isKnown ? 'Total de las cuotas' : 'Total del plan',
          value: formatCOPDecimal(preview.plan.total),
        },
        ...(preview.plan.interest !== null
          ? [
              {
                label: 'Intereses totales',
                value: formatCOPDecimal(preview.plan.interest),
              },
            ]
          : []),
        ...(hasHistoricalPayments
          ? [
              {
                label: 'Cuotas ya pagadas',
                value: String(historicalPaidInstallments),
              },
            ]
          : []),
      ]
    : [];

  return (
    <ObligationPreviewSection
      id="credit-preview-title"
      heading="Revisa tu crédito"
      description="Comprueba cómo quedará registrado antes de guardarlo."
      badge={isKnown ? 'Cuotas conocidas' : 'Cuotas calculadas'}
      title={title}
      titlePlaceholder="Nombre del crédito"
      counterparty={creditorName}
      counterpartyLabel="A favor de"
      loading={preview.status === 'loading'}
      primaryLabel={
        ready
          ? isKnown
            ? 'Cuota mensual'
            : 'Cuota mensual estimada'
          : undefined
      }
      primaryValue={
        ready ? formatCOPDecimal(preview.plan.installmentAmount) : undefined
      }
      secondaryLabel={ready ? 'Último vencimiento' : undefined}
      secondaryValue={
        lastDueDate ? (
          <time dateTime={lastDueDate}>{formatDateLong(lastDueDate)}</time>
        ) : (
          'Por definir'
        )
      }
      detailsTitle={ready ? 'Desglose del crédito' : undefined}
      details={details}
      footer={
        ready && (hasHistoricalPayments || !isKnown) ? (
          <div className="flex items-start gap-2.5">
            <IconInfoCircle
              size={17}
              strokeWidth={1.75}
              className="mt-0.5 shrink-0 text-muted"
              aria-hidden="true"
            />

            <Typography type="body-xs" color="muted">
              {hasHistoricalPayments
                ? 'El total corresponde al plan completo e incluye las cuotas que ya pagaste. No representa el saldo pendiente.'
                : 'La última cuota puede variar por redondeo. El cálculo no incluye seguros, comisiones ni intereses de mora.'}
            </Typography>
          </div>
        ) : null
      }
    >
      {preview.status === 'idle' && (
        <IllustratedEmptyState
          icon={IconCalculator}
          title="Tu plan de cuotas"
          description="Completa las condiciones del crédito para consultar el resumen."
          className="py-5"
        />
      )}

      {preview.status === 'loading' && (
        <div role="status" className="grid gap-4 sm:grid-cols-2">
          <span className="sr-only">Calculando el plan de cuotas</span>

          {['amount', 'date'].map((key) => (
            <div key={key} className="space-y-2">
              <Skeleton className="h-3 w-28 rounded-md" />
              <Skeleton className="h-7 w-36 rounded-md" />
            </div>
          ))}
        </div>
      )}

      {preview.status === 'error' && (
        <div
          role="alert"
          className="flex flex-col items-center gap-3 py-5 text-center"
        >
          <IconInfoCircle
            size={28}
            strokeWidth={1.5}
            className="text-amber-600"
            aria-hidden="true"
          />

          <div className="space-y-1">
            <Typography type="body-sm" weight="semibold">
              No pudimos calcular el plan
            </Typography>

            <Typography type="body-xs" color="muted">
              {preview.message}
            </Typography>
          </div>

          <Button type="button" variant="outline" size="sm" onPress={onRetry}>
            <IconRefresh size={16} strokeWidth={1.75} aria-hidden="true" />
            Volver a intentar
          </Button>
        </div>
      )}
    </ObligationPreviewSection>
  );
};
