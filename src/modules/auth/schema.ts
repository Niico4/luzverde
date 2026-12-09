import { z } from 'zod';

const email = z
  .string()
  .trim()
  .min(1, 'Ingresa tu correo electrónico.')
  .max(254, 'El correo es demasiado largo.')
  .pipe(z.email({ error: 'Ingresa un correo válido.' }));

const password = z
  .string()
  .min(8, 'La contraseña debe tener al menos 8 caracteres.')
  .regex(/[A-Za-z]/, 'Incluye al menos una letra.')
  .regex(/[0-9]/, 'Incluye al menos un número.')
  .refine((value) => new TextEncoder().encode(value).length <= 72, {
    error: 'La contraseña es demasiado larga.',
  });

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Ingresa tu contraseña.'),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    firstName: z
      .string()
      .trim()
      .min(1, 'Ingresa tu nombre.')
      .max(100, 'El nombre es muy largo.'),
    lastName: z
      .string()
      .trim()
      .max(100, 'El apellido es muy largo.')
      .optional()
      .default(''),
    email,
    password,
    confirmPassword: z.string().min(1, 'Confirma tu contraseña.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Las contraseñas no coinciden.',
  });

export type RegisterInput = z.infer<typeof registerSchema>;

export const forgotPasswordSchema = z.object({ email });

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password,
    confirmPassword: z.string().min(1, 'Confirma tu contraseña.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Las contraseñas no coinciden.',
  });

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const profileSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, 'Ingresa tu nombre.')
    .max(100, 'El nombre es muy largo.'),
  lastName: z.string().trim().max(100, 'El apellido es muy largo.'),
  avatarUrl: z
    .string()
    .trim()
    .max(4096)
    .pipe(
      z.union([z.literal(''), z.url({ protocol: /^https?$/ })], {
        error: 'Ingresa una URL válida.',
      }),
    )
    .optional(),
});

export type ProfileInput = z.infer<typeof profileSchema>;

export const oauthProviderSchema = z.enum(['google', 'apple']);
