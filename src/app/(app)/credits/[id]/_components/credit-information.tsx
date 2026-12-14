import { Typography } from '@heroui/react';

import { formatDateLong } from '@/lib/dates';
import { formatCOP, percent } from '@/lib/money';
import type {
  CreditWithCategory,
  InstallmentRow,
} from '@/modules/finance/types';

interface CreditInformationProps {
  credit: CreditWithCategory;
  firstInstallment?: InstallmentRow;
}

export const CreditInformation = ({
  credit,
  firstInstallment,
}: CreditInformationProps) => {
  const fields = [];
  if (credit.mode === 'KNOWN') {
    fields.push({ label: 'Modalidad', value: 'Cuotas conocidas' });
  } else if (
    credit.principal_amount !== null &&
    credit.interest_rate !== null
  ) {
    fields.push(
      { label: 'Capital inicial', value: formatCOP(credit.principal_amount) },
      {
        label: 'Tasa de interés',
        value: `${percent(credit.interest_rate)} ${
          credit.rate_type === 'EA' ? 'EA' : 'mensual'
        }`,
      },
    );
  }
  fields.push(
    {
      label:
        credit.mode === 'KNOWN' ? 'Importe de cada cuota' : 'Cuota estimada',
      value: firstInstallment ? formatCOP(firstInstallment.total_amount) : '—',
    },
    {
      label: 'Primer vencimiento',
      value: formatDateLong(credit.first_due_date),
    },
  );

  return (
    <section
      aria-labelledby="credit-information-heading"
      className="@container flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-surface p-4 @min-[640px]:p-5"
    >
      <Typography id="credit-information-heading" type="h2">
        Información del crédito
      </Typography>

      <dl className="grid min-w-0 grid-cols-2 gap-x-5 gap-y-5 @min-[760px]:grid-cols-4">
        {fields.map(({ label, value }) => (
          <div key={label} className="min-w-0 space-y-1.5">
            <dt className="typography--body-xs text-muted">{label}</dt>

            <dd className="typography--body font-semibold wrap-break-word text-foreground tabular-nums">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      {credit.description && (
        <div className="space-y-1.5 border-t border-border pt-4">
          <Typography type="body-sm" weight="medium">
            Descripción
          </Typography>

          <p className="typography--body-sm leading-relaxed wrap-break-word whitespace-pre-wrap text-muted">
            {credit.description}
          </p>
        </div>
      )}
    </section>
  );
};
