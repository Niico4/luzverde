import { z } from 'zod';

import { emailSchema } from '@/modules/auth/schema';

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string({ error: 'Ingresa tu contraseña.' })
    .min(1, 'Ingresa tu contraseña.'),
});

export type LoginInput = z.infer<typeof loginSchema>;
