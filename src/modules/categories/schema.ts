import { z } from 'zod';

import { Constants, type Database } from '@/lib/supabase/database.types';

export const categoryScopeSchema = z.enum([
  'CREDIT',
  'SIMPLE_ACCOUNT',
  'INCOME',
]);

export const categoryNameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Ingresa un nombre.')
    .max(80, 'El nombre es muy largo.'),
});

export const categorySchema = categoryNameSchema.extend({
  entityScope: categoryScopeSchema,
});

export const renameCategorySchema = categoryNameSchema.extend({
  categoryId: z.uuid(),
});

export const deleteCategorySchema = z.uuid();

export const setCategoryHiddenSchema = z.object({
  categoryId: z.uuid(),
  hidden: z.boolean(),
});

export const categoryRowSchema = z.object({
  id: z.guid(),
  user_id: z.guid().nullable(),
  name: z.string(),
  entity_scope: z.enum(Constants.public.Enums.entity_scope),
  is_system: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
}) satisfies z.ZodType<Database['public']['Tables']['categories']['Row']>;

export type CategoryScope = z.output<typeof categoryScopeSchema>;

export type CategoryNameInput = z.input<typeof categoryNameSchema>;
export type CategoryNameOutput = z.output<typeof categoryNameSchema>;

export type CategoryInput = z.input<typeof categorySchema>;
export type CategoryOutput = z.output<typeof categorySchema>;

export type CategoryRow = z.output<typeof categoryRowSchema>;

export type CategoryWithHidden = CategoryRow & {
  hidden: boolean;
};

export const categoryRefSchema = categoryRowSchema.pick({
  id: true,
  name: true,
  entity_scope: true,
  is_system: true,
  user_id: true,
});

export type CategoryRef = z.infer<typeof categoryRefSchema>;
