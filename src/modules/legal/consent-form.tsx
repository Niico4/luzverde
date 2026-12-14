'use client';
import { Button } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useForm } from 'react-hook-form';

import { type Acceptance, acceptanceSchema, legalVersions } from './acceptance';

export function ConsentForm({
  onAccept,
}: {
  onAccept: (values: Acceptance) => void | Promise<void>;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Acceptance>({
    resolver: zodResolver(acceptanceSchema),
    defaultValues: legalVersions,
  });
  return (
    <form className="grid gap-4" onSubmit={handleSubmit(onAccept)}>
      <h1 className="typography--h1 font-semibold">Antes de continuar</h1>
      <p>
        Lee los{' '}
        <Link className="text-accent underline" href="/terms" target="_blank">
          términos de uso
        </Link>{' '}
        y la{' '}
        <Link className="text-accent underline" href="/privacy" target="_blank">
          política de privacidad
        </Link>
        . Puedes solicitar una copia de tu autorización al responsable.
      </p>
      <label>
        <input type="checkbox" required {...register('adult')} /> Declaro que
        tengo al menos 18 años.
      </label>
      <label>
        <input type="checkbox" required {...register('accepted')} /> Acepto los
        términos de uso.
      </label>
      <label>
        <input type="checkbox" required {...register('authorized')} /> Autorizo
        a Nicolás Garzón a tratar mis datos para gestionar mi cuenta, organizar
        los compromisos que registre y atender las comunicaciones descritas en
        la política.
      </label>
      {Object.keys(errors).length > 0 && (
        <p role="alert">
          Debes confirmar las tres declaraciones para continuar.
        </p>
      )}
      <Button type="submit" isPending={isSubmitting}>
        Aceptar y continuar
      </Button>
    </form>
  );
}
