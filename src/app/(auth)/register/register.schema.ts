import { z } from 'zod';

import { emailSchema, passwordSchema } from '@/modules/auth/schema';

export const registerSchema = z
  .object({
    firstName: z
      .string({ error: 'Ingresa tu nombre.' })
      .trim()
      .min(1, 'Ingresa tu nombre.')
      .max(100, 'El nombre es muy largo.'),

    lastName: z
      .string()
      .trim()
      .max(100, 'El apellido es muy largo.')
      .optional()
      .default(''),

    email: emailSchema,

    password: passwordSchema,

    confirmPassword: z
      .string({ error: 'Confirma tu contraseña.' })
      .min(1, 'Confirma tu contraseña.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Las contraseñas no coinciden.',
  });

export type RegisterInput = z.input<typeof registerSchema>;
export type RegisterOutput = z.output<typeof registerSchema>;
