import { z } from 'zod';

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

export type ProfileInput = z.input<typeof profileSchema>;
export type ProfileOutput = z.output<typeof profileSchema>;
