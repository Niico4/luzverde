import { z } from 'zod';

import { passwordSchema } from '@/modules/auth/schema';

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Confirma tu contraseña.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Las contraseñas no coinciden.',
  });

export type ResetPasswordInput = z.input<typeof resetPasswordSchema>;

export type ResetPasswordOutput = z.output<typeof resetPasswordSchema>;
