import { z } from 'zod';

export const emailSchema = z
  .string({ error: 'Ingresa tu correo electrónico.' })
  .trim()
  .min(1, 'Ingresa tu correo electrónico.')
  .max(254, 'El correo es demasiado largo.')
  .pipe(z.email({ error: 'Ingresa un correo válido.' }));

export const passwordSchema = z
  .string({ error: 'Ingresa tu contraseña.' })
  .min(8, 'La contraseña debe tener al menos 8 caracteres.')
  .regex(/[A-Za-z]/, 'Incluye al menos una letra.')
  .regex(/[0-9]/, 'Incluye al menos un número.')
  .refine((value) => new TextEncoder().encode(value).length <= 72, {
    error: 'La contraseña es demasiado larga.',
  });
