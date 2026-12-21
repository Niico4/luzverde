import { useController } from 'react-hook-form';

import type { CategoryRow } from '@/modules/categories/schema';
import { ObligationIdentityFields } from '@/modules/obligations/components/identity-fields';

import type { CreditFormInstance } from '../../credit-form-utils';

interface CreditGeneralFieldsProps {
  form: CreditFormInstance;
  categories: CategoryRow[];
  locked?: boolean;
}

const labels = {
  sectionTitle: 'Identifica tu crédito',
  sectionDescription:
    'Dale un nombre fácil de reconocer y añade los detalles que necesites.',
  titleLabel: 'Nombre del crédito',
  titlePlaceholder: 'Ej. Celular a cuotas',
  counterpartyLabel: '¿A quién le debes?',
  counterpartyPlaceholder: 'Ej. Bancolombia',
  descriptionLabel: 'Notas adicionales',
  descriptionPlaceholder: 'Ej. Condiciones o detalles importantes del crédito.',
};

export const CreditIdentitySection = ({
  form,
  categories,
  locked = false,
}: CreditGeneralFieldsProps) => {
  const { control } = form;

  const { field: title, fieldState: titleState } = useController({
    control,
    name: 'title',
  });

  const { field: creditor, fieldState: creditorState } = useController({
    control,
    name: 'creditorName',
  });

  const { field: category, fieldState: categoryState } = useController({
    control,
    name: 'categoryId',
  });

  const { field: description, fieldState: descriptionState } = useController({
    control,
    name: 'description',
  });

  return (
    <ObligationIdentityFields
      labels={labels}
      categories={categories}
      locked={locked}
      title={{
        ...title,
        value: title.value ?? '',
        error: titleState.error?.message,
      }}
      counterparty={{
        ...creditor,
        value: creditor.value ?? '',
        error: creditorState.error?.message,
      }}
      category={{
        ...category,
        value: category.value ?? '',
        error: categoryState.error?.message,
      }}
      description={{
        ...description,
        value: description.value ?? '',
        error: descriptionState.error?.message,
      }}
    />
  );
};
