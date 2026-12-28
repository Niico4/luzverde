import 'server-only';

import { readResult } from '@/lib/supabase/read-result';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import {
  type CategoryRef,
  type CategoryScope,
  type CategoryWithHidden,
  categoryRefSchema,
  categoryRowSchema,
} from './schema';

export async function getCategoryOptions(
  scope: CategoryScope,
  currentId?: string | null,
  existingCategories?: CategoryWithHidden[],
): Promise<CategoryWithHidden[]> {
  const categories = existingCategories ?? (await getAllCategories());

  return categories.filter(
    (category) =>
      category.entity_scope === scope &&
      (!category.hidden || category.id === currentId),
  );
}

export async function getAllCategories(): Promise<CategoryWithHidden[]> {
  const supabase = await createSupabaseServerClient();

  const [categoriesResult, hiddenResult] = await Promise.all([
    supabase.from('categories').select('*').order('entity_scope').order('name'),

    supabase.from('hidden_categories').select('category_id'),
  ]);

  const hiddenCategories = readResult(
    hiddenResult,
    'cargar las categorías ocultas',
  );

  const hiddenIds = new Set(
    (hiddenCategories ?? []).map((category) => category.category_id),
  );

  const categories = categoryRowSchema
    .array()
    .parse(readResult(categoriesResult, 'cargar las categorías'));

  return categories.map((category) => ({
    ...category,
    hidden: hiddenIds.has(category.id),
  }));
}

type ServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

const CATEGORY_FIELDS = 'id,name,entity_scope,is_system,user_id';

export async function loadCategories(
  supabase: ServerClient,
): Promise<Map<string, CategoryRef>> {
  const result = await supabase.from('categories').select(CATEGORY_FIELDS);

  const categories = categoryRefSchema
    .array()
    .parse(readResult(result, 'cargar las categorías'));

  return new Map(
    categories.map((category: CategoryRef) => [category.id, category]),
  );
}
