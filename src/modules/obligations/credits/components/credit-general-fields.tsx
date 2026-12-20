'use client';

import {
  FieldError,
  Input,
  Label,
  ListBox,
  Select,
  TextArea,
  TextField,
  Typography,
} from '@heroui/react';
import { Controller } from 'react-hook-form';

import type { CategoryRow } from '@/modules/categories/schema';

import {
  type CreditFormInstance,
  SECTION_CLASS_NAME,
} from '../credit-form-utils';

const EMPTY_CATEGORY = '__empty__';

interface CreditGeneralFieldsProps {
  form: CreditFormInstance;
  categories: CategoryRow[];
  locked?: boolean;
}

export const CreditGeneralFields = ({
  form,
  categories,
  locked = false,
}: CreditGeneralFieldsProps) => {
  const {
    control,
    formState: { isSubmitting },
  } = form;

  const disabled = locked || isSubmitting;

  return (
    <section className={SECTION_CLASS_NAME}>
      <header className="space-y-1">
        <Typography type="h2">Información general</Typography>

        <Typography type="body-sm" color="muted">
          Identifica el crédito que quieres organizar.
        </Typography>
      </header>

      <Controller
        name="title"
        control={control}
        render={({ field, fieldState }) => (
          <TextField
            name={field.name}
            value={field.value}
            onChange={field.onChange}
            isRequired
            isDisabled={disabled}
            isInvalid={fieldState.invalid}
            validationBehavior="aria"
            className="w-full"
          >
            <Label>Nombre del crédito</Label>

            <Input
              ref={field.ref}
              onBlur={field.onBlur}
              variant="secondary"
              placeholder="Ej. Financiación del celular"
            />

            <FieldError>{fieldState.error?.message}</FieldError>
          </TextField>
        )}
      />

      <div className="grid min-w-0 gap-4 sm:grid-cols-2">
        <Controller
          name="creditorName"
          control={control}
          render={({ field, fieldState }) => (
            <TextField
              name={field.name}
              value={field.value ?? ''}
              onChange={field.onChange}
              isDisabled={disabled}
              isInvalid={fieldState.invalid}
              validationBehavior="aria"
              className="min-w-0"
            >
              <Label>
                Entidad o acreedor
                <span className="typography--body-xs ml-1 font-normal text-muted">
                  (opcional)
                </span>
              </Label>

              <Input
                ref={field.ref}
                onBlur={field.onBlur}
                variant="secondary"
                placeholder="Ej. Bancolombia"
              />

              <FieldError>{fieldState.error?.message}</FieldError>
            </TextField>
          )}
        />

        <Controller
          name="categoryId"
          control={control}
          render={({ field, fieldState }) => (
            <Select
              name={field.name}
              value={field.value || EMPTY_CATEGORY}
              onChange={(value) =>
                field.onChange(
                  value == null || value === EMPTY_CATEGORY
                    ? ''
                    : String(value),
                )
              }
              onBlur={field.onBlur}
              isDisabled={disabled}
              isInvalid={fieldState.invalid}
              validationBehavior="aria"
              variant="secondary"
              fullWidth
              className="min-w-0"
            >
              <Label>Categoría</Label>

              <Select.Trigger ref={field.ref}>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>

              <Select.Popover>
                <ListBox>
                  <ListBox.Item id={EMPTY_CATEGORY} textValue="Sin categoría">
                    Sin categoría
                    <ListBox.ItemIndicator />
                  </ListBox.Item>

                  {categories.map((category) => (
                    <ListBox.Item
                      key={category.id}
                      id={category.id}
                      textValue={category.name}
                    >
                      {category.name}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>

              <FieldError>{fieldState.error?.message}</FieldError>
            </Select>
          )}
        />
      </div>

      <Controller
        name="description"
        control={control}
        render={({ field, fieldState }) => (
          <TextField
            name={field.name}
            value={field.value ?? ''}
            onChange={field.onChange}
            isDisabled={disabled}
            isInvalid={fieldState.invalid}
            validationBehavior="aria"
            className="w-full"
          >
            <Label>
              Descripción
              <span className="typography--body-xs ml-1 font-normal text-muted">
                (opcional)
              </span>
            </Label>

            <TextArea
              ref={field.ref}
              onBlur={field.onBlur}
              variant="secondary"
              placeholder="Agrega algún detalle sobre este crédito."
              rows={3}
            />

            <FieldError>{fieldState.error?.message}</FieldError>
          </TextField>
        )}
      />
    </section>
  );
};
