import { Typography } from '@heroui/react';

import { formatDateLong, isValidISODate } from '@/lib/dates';

import { ObligationPreviewSection } from '../../../components/preview-section';

interface AccountPreviewProps {
  type: 'ACCOUNT_PAYABLE' | 'ACCOUNT_RECEIVABLE';
  title: string;
  counterpartyName?: string | null;
  dueDate?: string | null;
  total?: string;
  historical?: string;
  remaining?: string;
  hasPreviousPayment: boolean;
  editing?: boolean;
}

export const AccountPreviewSection = ({
  type,
  title,
  counterpartyName,
  dueDate,
  total,
  historical,
  remaining,
  hasPreviousPayment,
}: AccountPreviewProps) => {
  const receivable = type === 'ACCOUNT_RECEIVABLE';

  const formattedDate =
    dueDate && isValidISODate(dueDate) ? formatDateLong(dueDate) : null;

  const details =
    hasPreviousPayment && total && historical
      ? [
          {
            label: 'Importe original',
            value: total,
          },
          {
            label: `Ya ${receivable ? 'recibido' : 'pagado'}`,
            value: `− ${historical}`,
          },
        ]
      : [];

  return (
    <ObligationPreviewSection
      id="account-preview-title"
      heading="Revisa tu cuenta"
      description="Comprueba cómo quedará registrada antes de guardarla."
      badge={receivable ? 'Por cobrar' : 'Por pagar'}
      badgeAccent={receivable}
      title={title}
      titlePlaceholder="Nombre de la cuenta"
      counterparty={counterpartyName}
      counterpartyLabel={receivable ? 'Te debe' : 'A favor de'}
      primaryLabel={receivable ? 'Te falta cobrar' : 'Te falta pagar'}
      primaryValue={remaining}
      secondaryLabel="Fecha de vencimiento"
      secondaryValue={formattedDate}
      detailsTitle="Desglose del importe"
      details={details}
      footer={
        !remaining ? (
          <Typography type="body-xs" color="muted">
            Ingresa un importe válido para consultar el saldo pendiente.
          </Typography>
        ) : null
      }
    />
  );
};
