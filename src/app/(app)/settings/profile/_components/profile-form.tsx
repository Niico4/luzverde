'use client';

import {
  Avatar,
  Button,
  Card,
  Description,
  FieldError,
  Input,
  Label,
  Separator,
  Spinner,
  TextField,
  Typography,
  toast,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { IconCheck, IconLock } from '@tabler/icons-react';
import { unstable_rethrow } from 'next/navigation';
import { Controller, useForm } from 'react-hook-form';
import type { z } from 'zod';

import { updateProfileAction } from '../actions';
import { profileSchema } from '../schema';

interface ProfileFormProps {
  firstName: string;
  lastName: string;
  avatarUrl: string;
  email: string;
}

type ProfileInput = z.input<typeof profileSchema>;
type ProfileOutput = z.output<typeof profileSchema>;

export const ProfileForm = ({
  firstName,
  lastName,
  avatarUrl,
  email,
}: ProfileFormProps) => {
  const {
    control,
    handleSubmit,
    reset,
    formState: { isDirty, isSubmitting },
  } = useForm<ProfileInput, unknown, ProfileOutput>({
    resolver: zodResolver(profileSchema),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: {
      firstName,
      lastName,
      avatarUrl,
    },
  });

  const fullName = [firstName, lastName].filter(Boolean).join(' ').trim();

  const initials =
    [firstName, lastName]
      .filter(Boolean)
      .map((name) => name.trim().charAt(0))
      .join('')
      .toUpperCase() || 'U';

  const onSubmit = async (values: ProfileOutput) => {
    try {
      const result = await updateProfileAction(values);

      if (result.status === 'error') {
        toast.danger('No pudimos actualizar tu perfil', {
          description: result.message,
        });

        return;
      }

      if (result.status !== 'success') {
        throw new Error('Unexpected update profile result');
      }

      reset({
        firstName: values.firstName,
        lastName: values.lastName ?? '',
        avatarUrl: values.avatarUrl ?? '',
      });

      toast.success('Perfil actualizado', {
        description: 'Tus cambios se guardaron correctamente.',
      });
    } catch (error) {
      unstable_rethrow(error);

      toast.danger('No pudimos confirmar los cambios', {
        description:
          'Actualiza la página y verifica tu perfil antes de volver a intentarlo.',
      });
    }
  };

  return (
    <Card className="min-w-0">
      <Card.Content className="min-w-0">
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex min-w-0 flex-col gap-5"
          aria-labelledby="profile-information"
          aria-busy={isSubmitting}
          noValidate
        >
          {/* Encabezado */}
          <header className="space-y-1">
            <Typography type="h2" id="profile-information">
              Información personal
            </Typography>

            <p className="typography--body-sm text-muted">
              Así te identificamos dentro de LuzVerde.
            </p>
          </header>

          {/* Identidad */}
          <div className="flex min-w-0 items-center gap-4">
            <Avatar color="accent" variant="soft" className="size-16 shrink-0">
              {avatarUrl && <Avatar.Image src={avatarUrl} alt="" />}

              <Avatar.Fallback>{initials}</Avatar.Fallback>
            </Avatar>

            <div className="min-w-0 space-y-1">
              <Typography
                type="h3"
                weight="semibold"
                className="wrap-break-word"
              >
                {fullName}
              </Typography>

              <p className="typography--body-sm text-muted">
                Foto de perfil actual
              </p>
            </div>
          </div>

          <Separator />

          {/* Nombre y apellido */}
          <div className="grid min-w-0 gap-4 @min-[480px]:grid-cols-2">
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
                  isDisabled={isSubmitting}
                  isRequired
                  validationBehavior="aria"
                  className="w-full min-w-0"
                >
                  <Label>Nombre</Label>

                  <Input
                    ref={field.ref}
                    variant="secondary"
                    autoComplete="given-name"
                    placeholder="Tu nombre"
                  />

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
                  value={field.value ?? ''}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  isInvalid={fieldState.invalid}
                  isDisabled={isSubmitting}
                  validationBehavior="aria"
                  className="w-full min-w-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Label>Apellido</Label>

                    <span className="typography--body-xs text-muted">
                      Opcional
                    </span>
                  </div>

                  <Input
                    ref={field.ref}
                    variant="secondary"
                    autoComplete="family-name"
                    placeholder="Tu apellido"
                  />

                  <FieldError>{fieldState.error?.message}</FieldError>
                </TextField>
              )}
            />
          </div>

          {/* Correo electrónico */}
          <TextField
            type="email"
            value={email}
            isReadOnly
            className="w-full min-w-0"
          >
            <div className="flex items-center justify-between gap-2">
              <Label>Correo electrónico</Label>

              <IconLock
                size={16}
                strokeWidth={1.75}
                className="text-muted"
                aria-hidden="true"
              />
            </div>

            <Input
              variant="secondary"
              autoComplete="email"
              className="text-muted"
            />

            <Description>
              El correo está asociado a tu cuenta de acceso.
            </Description>
          </TextField>

          {/* Foto de perfil */}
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
                isDisabled={isSubmitting}
                validationBehavior="aria"
                className="w-full min-w-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <Label>Foto de perfil</Label>

                  <span className="typography--body-xs text-muted">
                    Opcional
                  </span>
                </div>

                <Input
                  ref={field.ref}
                  variant="secondary"
                  placeholder="https://..."
                  autoComplete="url"
                />

                <Description>Introduce la URL de una imagen.</Description>

                <FieldError>{fieldState.error?.message}</FieldError>
              </TextField>
            )}
          />

          {/* Acciones */}
          <Separator />

          <div className="flex flex-col gap-2 @min-[480px]:flex-row @min-[480px]:justify-end">
            {isDirty && (
              <Button
                type="button"
                variant="ghost"
                size="md"
                isDisabled={isSubmitting}
                onPress={() => reset()}
                className="min-h-11 w-full @min-[480px]:w-auto"
              >
                Descartar cambios
              </Button>
            )}

            <Button
              type="submit"
              variant="primary"
              size="md"
              isPending={isSubmitting}
              isDisabled={!isDirty || isSubmitting}
              className="min-h-11 w-full @min-[480px]:w-auto"
            >
              {isSubmitting ? (
                <Spinner size="sm" color="current" aria-hidden="true" />
              ) : (
                <IconCheck size={18} strokeWidth={1.75} aria-hidden="true" />
              )}

              {isSubmitting ? 'Guardando…' : 'Guardar cambios'}
            </Button>
          </div>
        </form>
      </Card.Content>
    </Card>
  );
};
