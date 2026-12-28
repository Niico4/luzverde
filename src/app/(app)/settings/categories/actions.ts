'use server';

import {
  type ActionState,
  actionError,
  actionSuccess,
  fieldErrorsFrom,
} from '@/lib/action-state';
import { toUserMessage } from '@/lib/errors';
import { refreshCurrentRoute } from '@/lib/revalidation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  categorySchema,
  deleteCategorySchema,
  renameCategorySchema,
  setCategoryHiddenSchema,
} from '@/modules/categories/schema';

export async function createCategoryAction(
  input: unknown,
): Promise<ActionState> {
  const parsed = categorySchema.safeParse(input);

  if (!parsed.success) {
    return actionError('Revisa los datos.', fieldErrorsFrom(parsed.error));
  }

  const data = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc('create_category', {
    p_name: data.name,
    p_entity_scope: data.entityScope,
  });

  if (error) {
    return actionError(toUserMessage(error));
  }

  refreshCurrentRoute();

  return actionSuccess('Categoría creada.');
}

export async function renameCategoryAction(
  categoryId: string,
  name: string,
): Promise<ActionState> {
  const parsed = renameCategorySchema.safeParse({
    categoryId,
    name,
  });

  if (!parsed.success) {
    return actionError('Revisa los datos.', fieldErrorsFrom(parsed.error));
  }

  const data = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc('update_category', {
    p_category_id: data.categoryId,
    p_name: data.name,
  });

  if (error) {
    return actionError(toUserMessage(error));
  }

  refreshCurrentRoute();

  return actionSuccess('Categoría actualizada.');
}

export async function deleteCategoryAction(
  categoryId: string,
): Promise<ActionState> {
  const parsed = deleteCategorySchema.safeParse(categoryId);

  if (!parsed.success) {
    return actionError('La categoría no es válida.');
  }

  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc('delete_category', {
    p_category_id: parsed.data,
  });

  if (error) {
    return actionError(toUserMessage(error));
  }

  refreshCurrentRoute();

  return actionSuccess('Categoría eliminada.');
}

export async function setCategoryHiddenAction(
  categoryId: string,
  hidden: boolean,
): Promise<ActionState> {
  const parsed = setCategoryHiddenSchema.safeParse({
    categoryId,
    hidden,
  });

  if (!parsed.success) {
    return actionError(
      'Los datos de visibilidad no son válidos.',
      fieldErrorsFrom(parsed.error),
    );
  }

  const data = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc('set_category_hidden', {
    p_category_id: data.categoryId,
    p_hidden: data.hidden,
  });

  if (error) {
    return actionError(toUserMessage(error));
  }

  refreshCurrentRoute();

  return actionSuccess(
    data.hidden ? 'Categoría oculta.' : 'Categoría visible de nuevo.',
  );
}
