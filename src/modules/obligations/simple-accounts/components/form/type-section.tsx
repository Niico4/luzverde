import { IconArrowDownLeft, IconArrowUpRight } from '@tabler/icons-react';
import { type Control, Controller } from 'react-hook-form';

import {
  SelectionCardGroup,
  type SelectionCardOption,
} from '../../../../components/selection-card-group';
import type { AccountInput } from '../../schema';

interface AccountTypeSectionProps {
  control: Control<AccountInput>;
  locked: boolean;
}

const accountTypes = [
  {
    value: 'ACCOUNT_PAYABLE',
    label: 'Cuenta por pagar',
    description: 'Dinero que debes pagar a alguien.',
    icon: IconArrowUpRight,
  },
  {
    value: 'ACCOUNT_RECEIVABLE',
    label: 'Cuenta por cobrar',
    description: 'Dinero que alguien debe pagarte.',
    icon: IconArrowDownLeft,
  },
] as const satisfies readonly SelectionCardOption[];

export const AccountTypeSection = ({
  control,
  locked,
}: AccountTypeSectionProps) => {
  return (
    <Controller
      name="type"
      control={control}
      render={({ field, fieldState }) => (
        <SelectionCardGroup
          title="¿Qué quieres registrar?"
          description="Elige según si tú debes el dinero o alguien te lo debe."
          ariaLabel="Tipo de cuenta"
          name={field.name}
          value={field.value}
          options={accountTypes}
          onChange={field.onChange}
          onBlur={field.onBlur}
          disabled={locked}
          required
          invalid={fieldState.invalid}
          error={fieldState.error?.message}
        />
      )}
    />
  );
};
