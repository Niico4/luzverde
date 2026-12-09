'use client';

import {
  Button,
  Description,
  ErrorMessage,
  FieldError,
  Input,
  Label,
  TextField,
  Typography,
} from '@heroui/react';
import { Controller } from 'react-hook-form';

import { useActionForm } from '@/lib/use-action-form';
import { updateProfileAction } from '@/modules/auth/actions';
import { profileSchema } from '@/modules/auth/schema';

interface ProfileFormProps {
  firstName: string;
  lastName: string;
  avatarUrl: string;
  email: string;
}

export function ProfileForm({
  firstName,
  lastName,
  avatarUrl,
  email,
}: ProfileFormProps) {
  const { form, state, submit, pending } = useActionForm(
    profileSchema,
    updateProfileAction,
    {
      firstName,
      lastName,
      avatarUrl,
    },
  );

  const { control } = form;

  return (
    <form
      onSubmit={submit}
      className="space-y-4"
      aria-busy={pending}
      noValidate
    >
      <TextField type="email" value={email} isReadOnly>
        <Label>Correo electrónico</Label>

        <Input />

        <Description>
          El correo se gestiona desde tu cuenta de acceso.
        </Description>
      </TextField>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Controller
          control={control}
          name="firstName"
          render={({ field, fieldState }) => (
            <TextField
              name={field.name}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              isInvalid={fieldState.invalid}
              isDisabled={pending}
              isRequired
              validationBehavior="aria"
            >
              <Label>Nombre</Label>

              <Input ref={field.ref} autoComplete="given-name" />

              <FieldError>{fieldState.error?.message}</FieldError>
            </TextField>
          )}
        />

        <Controller
          control={control}
          name="lastName"
          render={({ field, fieldState }) => (
            <TextField
              name={field.name}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              isInvalid={fieldState.invalid}
              isDisabled={pending}
              validationBehavior="aria"
            >
              <Label>
                Apellido{' '}
                <span className="text-muted font-normal">(opcional)</span>
              </Label>

              <Input ref={field.ref} autoComplete="family-name" />

              <FieldError>{fieldState.error?.message}</FieldError>
            </TextField>
          )}
        />
      </div>

      <Controller
        control={control}
        name="avatarUrl"
        render={({ field, fieldState }) => (
          <TextField
            name={field.name}
            type="url"
            value={field.value ?? ''}
            onChange={field.onChange}
            onBlur={field.onBlur}
            isInvalid={fieldState.invalid}
            isDisabled={pending}
            validationBehavior="aria"
          >
            <Label>
              URL de foto{' '}
              <span className="text-muted font-normal">(opcional)</span>
            </Label>

            <Input ref={field.ref} placeholder="https://…" autoComplete="url" />

            <FieldError>{fieldState.error?.message}</FieldError>
          </TextField>
        )}
      />

      {state.status === 'error' && (
        <ErrorMessage role="alert">{state.message}</ErrorMessage>
      )}

      {state.status === 'success' && (
        <Typography type="body-sm" className="text-accent" role="status">
          {state.message}
        </Typography>
      )}

      <Button type="submit" variant="primary" isPending={pending}>
        {pending ? 'Guardando…' : 'Guardar perfil'}
      </Button>
    </form>
  );
}
