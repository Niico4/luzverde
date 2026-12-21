import type { UseFormReturn } from 'react-hook-form';
import { Controller } from 'react-hook-form';

import type { CategoryRow } from '@/modules/categories/schema';

import { ObligationIdentityFields } from '../../../components/identity-fields';
import type { AccountInput, AccountOutput } from '../../schema';

type AccountControl = UseFormReturn<
  AccountInput,
  unknown,
  AccountOutput
>['control'];

interface AccountIdentitySectionProps {
  control: AccountControl;
  type: AccountInput['type'];
  categories: CategoryRow[];
  locked: boolean;
}

export const AccountIdentitySection = ({
  control,
  type,
  categories,
  locked,
}: AccountIdentitySectionProps) => {
  const receivable = type === 'ACCOUNT_RECEIVABLE';

  const labels = {
    sectionTitle: 'Identifica tu cuenta',
    sectionDescription:
      'Dale un nombre fácil de reconocer y añade los detalles que necesites.',
    titleLabel: 'Nombre de la cuenta',
    titlePlaceholder: receivable
      ? 'Ej. Diseño de afiches'
      : 'Ej. Arriendo de diciembre',
    counterpartyLabel: receivable
      ? '¿Quién debe pagarte?'
      : '¿A quién debes pagar?',
    counterpartyPlaceholder: receivable
      ? 'Ej. María o Cliente ABC'
      : 'Ej. Inmobiliaria o María',
    descriptionLabel: 'Notas adicionales',
    descriptionPlaceholder: receivable
      ? 'Ej. Servicio realizado y condiciones acordadas.'
      : 'Ej. Referencia o detalles importantes del pago.',
  };

  return (
    <Controller
      name="title"
      control={control}
      render={({ field: title, fieldState: titleState }) => (
        <Controller
          name="counterpartyName"
          control={control}
          render={({ field: counterparty, fieldState: counterpartyState }) => (
            <Controller
              name="categoryId"
              control={control}
              render={({ field: category, fieldState: categoryState }) => (
                <Controller
                  name="description"
                  control={control}
                  render={({
                    field: description,
                    fieldState: descriptionState,
                  }) => (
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
                        ...counterparty,
                        value: counterparty.value ?? '',
                        error: counterpartyState.error?.message,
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
                  )}
                />
              )}
            />
          )}
        />
      )}
    />
  );
};
