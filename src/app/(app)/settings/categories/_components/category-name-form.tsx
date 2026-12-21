import { Button, FieldError, Input, Spinner, TextField } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { IconCheck, IconPlus, IconX } from '@tabler/icons-react';
import { Controller, useForm } from 'react-hook-form';

import {
  type CategoryNameInput,
  type CategoryNameOutput,
  categoryNameSchema,
} from '@/modules/categories/schema';

interface CategoryNameFormProps {
  initialName?: string;
  disabled?: boolean;
  onSave: (name: string) => Promise<boolean>;
  onCancel?: () => void;
  onSaved?: () => void;
}

export const CategoryNameForm = ({
  initialName = '',
  disabled = false,
  onSave,
  onCancel,
  onSaved,
}: CategoryNameFormProps) => {
  const isEditing = onCancel !== undefined;

  const {
    control,
    handleSubmit,
    reset,
    formState: { isDirty, isSubmitting },
  } = useForm<CategoryNameInput, unknown, CategoryNameOutput>({
    resolver: zodResolver(categoryNameSchema),
    defaultValues: {
      name: initialName,
    },
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  });

  const pending = disabled || isSubmitting;

  const onSubmit = async ({ name }: CategoryNameOutput) => {
    if (disabled || !isDirty) return;

    const success = await onSave(name);

    if (!success) return;

    if (isEditing) {
      onSaved?.();
      return;
    }

    reset({ name: '' });
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="flex min-w-0 items-start gap-2"
      aria-busy={isSubmitting}
      noValidate
    >
      <Controller
        control={control}
        name="name"
        render={({ field, fieldState }) => (
          <TextField
            name={field.name}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            isInvalid={fieldState.invalid}
            isDisabled={pending}
            validationBehavior="aria"
            aria-label={
              isEditing
                ? 'Nuevo nombre de la categoría'
                : 'Nombre de la categoría'
            }
            className="min-w-0 flex-1"
          >
            <Input
              ref={field.ref}
              variant="secondary"
              autoFocus={isEditing}
              placeholder="Nombre de la categoría"
            />

            <FieldError>{fieldState.error?.message}</FieldError>
          </TextField>
        )}
      />

      <Button
        type="submit"
        variant="primary"
        size="md"
        isIconOnly={isEditing}
        isPending={isSubmitting}
        isDisabled={pending || !isDirty}
        aria-label={isEditing ? 'Guardar nombre' : 'Crear categoría'}
        className="min-h-10 shrink-0"
      >
        {isSubmitting ? (
          <Spinner size="sm" color="current" aria-hidden="true" />
        ) : isEditing ? (
          <IconCheck size={18} strokeWidth={1.75} aria-hidden="true" />
        ) : (
          <IconPlus size={18} strokeWidth={1.75} aria-hidden="true" />
        )}

        {!isEditing && (isSubmitting ? 'Creando…' : 'Crear')}
      </Button>

      {isEditing && (
        <Button
          type="button"
          variant="ghost"
          size="md"
          isIconOnly
          isDisabled={pending}
          aria-label="Cancelar edición"
          onPress={onCancel}
          className="min-h-10 shrink-0"
        >
          <IconX size={18} strokeWidth={1.75} aria-hidden="true" />
        </Button>
      )}
    </form>
  );
};
