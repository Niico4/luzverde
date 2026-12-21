import { IconCalculator, IconListCheck } from '@tabler/icons-react';

import {
  SelectionCardGroup,
  type SelectionCardOption,
} from '@/modules/obligations/components/selection-card-group';

const creditModes = [
  {
    value: 'KNOWN',
    label: 'Conozco el valor de la cuota',
    description: 'Ya sé cuánto debo pagar cada mes.',
    icon: IconListCheck,
  },
  {
    value: 'CALCULATED',
    label: 'Quiero calcular mis cuotas',
    description: 'Tengo el importe del crédito y la tasa de interés.',
    icon: IconCalculator,
  },
] as const satisfies readonly SelectionCardOption[];

export type CreditMode = (typeof creditModes)[number]['value'];

interface CreditTypeSectionProps {
  name: string;
  value: CreditMode;
  onChange: (value: CreditMode) => void;
  onBlur: () => void;
  editing?: boolean;
  disabled?: boolean;
  error?: string;
}

export const CreditTypeSection = ({
  name,
  value,
  onChange,
  onBlur,
  editing = false,
  disabled = false,
  error,
}: CreditTypeSectionProps) => {
  return (
    <SelectionCardGroup
      title="¿Cómo quieres registrar tu crédito?"
      description={
        editing
          ? 'La modalidad no se puede cambiar después de crear el crédito.'
          : 'Elige según la información que tienes disponible.'
      }
      ariaLabel="Modalidad del crédito"
      name={name}
      value={value}
      options={creditModes}
      onChange={onChange}
      onBlur={onBlur}
      disabled={disabled || editing}
      required
      invalid={Boolean(error)}
      error={error}
    />
  );
};
