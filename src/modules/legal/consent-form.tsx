'use client';

import { Button, Checkbox, Description, Spinner } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { Controller, useForm } from 'react-hook-form';

import { type Acceptance, acceptanceSchema, legalVersions } from './acceptance';

export const ConsentForm = ({
  onAccept,
}: {
  onAccept: (values: Acceptance) => void | Promise<void>;
}) => {
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Acceptance>({
    resolver: zodResolver(acceptanceSchema),
    defaultValues: legalVersions,
  });

  const hasErrors = Object.keys(errors).length > 0;

  return (
    <form
      className="flex w-full flex-col gap-6"
      onSubmit={handleSubmit(onAccept)}
    >
      <header className="space-y-2">
        <h1 className="typography--h1 font-semibold">Antes de comenzar</h1>

        <p className="typography--body text-muted">
          Para crear tu cuenta, necesitamos confirmar algunos puntos
          importantes.
        </p>
      </header>

      <fieldset className="w-full divide-y divide-border">
        <legend className="sr-only">Declaraciones obligatorias</legend>

        <Controller
          name="adult"
          control={control}
          render={({ field }) => (
            <Checkbox
              name={field.name}
              isSelected={Boolean(field.value)}
              onChange={field.onChange}
              onBlur={field.onBlur}
              isInvalid={Boolean(errors.adult)}
              isRequired
              validationBehavior="aria"
              inputRef={field.ref}
              className="w-full py-4 first:pt-0"
            >
              <Checkbox.Content className="items-start gap-3">
                <Checkbox.Control className="mt-0.5 shrink-0">
                  <Checkbox.Indicator />
                </Checkbox.Control>

                <span className="typography--body-sm font-semibold">
                  Soy mayor de edad
                </span>
              </Checkbox.Content>

              <Description className="typography--body-sm text-muted">
                Confirmo que tengo al menos 18 años.
              </Description>
            </Checkbox>
          )}
        />

        <Controller
          name="accepted"
          control={control}
          render={({ field }) => (
            <Checkbox
              name={field.name}
              isSelected={Boolean(field.value)}
              onChange={field.onChange}
              onBlur={field.onBlur}
              isInvalid={Boolean(errors.accepted)}
              isRequired
              validationBehavior="aria"
              inputRef={field.ref}
              className="w-full py-4"
            >
              <Checkbox.Content className="items-start gap-3">
                <Checkbox.Control className="mt-0.5 shrink-0">
                  <Checkbox.Indicator />
                </Checkbox.Control>

                <span className="typography--body-sm font-semibold">
                  Acepto los términos de uso
                </span>
              </Checkbox.Content>

              <Description className="typography--body-sm text-muted">
                He leído y acepto las condiciones de uso de LuzVerde.
              </Description>
            </Checkbox>
          )}
        />

        <Controller
          name="authorized"
          control={control}
          render={({ field }) => (
            <Checkbox
              name={field.name}
              isSelected={Boolean(field.value)}
              onChange={field.onChange}
              onBlur={field.onBlur}
              isInvalid={Boolean(errors.authorized)}
              isRequired
              validationBehavior="aria"
              inputRef={field.ref}
              className="w-full py-4 last:pb-0"
            >
              <Checkbox.Content className="items-start gap-3">
                <Checkbox.Control className="mt-0.5 shrink-0">
                  <Checkbox.Indicator />
                </Checkbox.Control>

                <span className="typography--body-sm font-semibold">
                  Autorizo el tratamiento de mis datos
                </span>
              </Checkbox.Content>

              <Description className="typography--body-sm text-muted">
                Autorizo a Nicolás Garzón a tratar mis datos para gestionar mi
                cuenta, organizar los compromisos que registre y atender las
                comunicaciones descritas en la política de privacidad.
              </Description>
            </Checkbox>
          )}
        />
      </fieldset>

      <p className="typography--body-xs text-muted">
        Consulta los{' '}
        <Link
          href="/terms"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-accent underline underline-offset-2"
        >
          términos de uso
        </Link>{' '}
        y la{' '}
        <Link
          href="/privacy"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-accent underline underline-offset-2"
        >
          política de privacidad
        </Link>
        . Puedes solicitar una copia de tu autorización al responsable.
      </p>

      {hasErrors && (
        <p role="alert" className="typography--body-sm text-red-600">
          Debes confirmar las tres declaraciones para continuar.
        </p>
      )}

      <Button
        fullWidth
        type="submit"
        variant="primary"
        size="lg"
        isPending={isSubmitting}
        className="rounded-xl"
      >
        {({ isPending }) => (
          <>
            {isPending && <Spinner size="sm" color="current" />}
            {isPending ? 'Continuando…' : 'Aceptar y continuar'}
          </>
        )}
      </Button>
    </form>
  );
};
