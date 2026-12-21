import { Typography } from '@heroui/react';

import { formatDateLong } from '@/lib/dates';
import type { AccountDetail } from '@/modules/obligations/simple-accounts/queries';

interface AccountInformationProps {
  account: AccountDetail['account'];
}

export const AccountInformation = ({ account }: AccountInformationProps) => {
  const receivable = account.type === 'ACCOUNT_RECEIVABLE';

  const information = [
    {
      label: 'Tipo de cuenta',
      value: receivable ? 'Por cobrar' : 'Por pagar',
    },
    {
      label: 'Contraparte',
      value: account.counterparty_name || 'Sin contraparte',
    },
    {
      label: 'Categoría',
      value: account.category?.name ?? 'Sin categoría',
    },
    {
      label: 'Vencimiento original',
      value: formatDateLong(account.initial_due_date),
    },
    {
      label: 'Vencimiento actual',
      value: formatDateLong(account.due_date),
    },
  ];

  return (
    <section
      aria-labelledby="account-information-heading"
      className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-surface p-4 sm:p-5"
    >
      <Typography
        id="account-information-heading"
        type="body"
        weight="semibold"
      >
        Información de la cuenta
      </Typography>

      <dl className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-5 @min-[760px]:grid-cols-3">
        {information.map(({ label, value }) => (
          <div key={label} className="min-w-0 space-y-1">
            <dt className="typography--body-sm text-muted">{label}</dt>

            <dd className="typography--body-sm font-medium wrap-break-word tabular-nums">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      {account.description && (
        <div className="space-y-1.5 border-t border-border pt-4">
          <Typography type="body-sm" color="muted">
            Descripción
          </Typography>

          <Typography
            type="body-sm"
            className="wrap-break-word whitespace-pre-wrap"
          >
            {account.description}
          </Typography>
        </div>
      )}
    </section>
  );
};
