import {
  IconCircleCheck,
  IconClock,
  IconInfoCircle,
} from '@tabler/icons-react';

export const getIncomeFrequencyLabel = (
  frequency: string | null | undefined,
) => {
  switch (frequency) {
    case 'WEEKLY':
      return 'Semanal';
    case 'SEMIMONTHLY':
      return 'Quincenal';
    case 'MONTHLY':
      return 'Mensual';
    default:
      return null;
  }
};

interface IncomeStatusParams {
  received: boolean;
  scheduledDate: string;
  today?: string;
}

export const getIncomeStatus = ({
  received,
  scheduledDate,
  today,
}: IncomeStatusParams) => {
  if (received) {
    return {
      label: 'Recibido',
      color: 'success',
      className: 'text-accent',
      icon: IconCircleCheck,
    } as const;
  }

  if (today && scheduledDate < today) {
    return {
      label: 'Atrasado',
      color: 'warning',
      className: 'text-amber-600',
      icon: IconInfoCircle,
    } as const;
  }

  return {
    label: 'Por recibir',
    color: 'default',
    className: 'text-muted',
    icon: IconClock,
  } as const;
};
