import 'server-only';

import { measureServerOperation } from '@/lib/performance-request';
import { readResult } from '@/lib/supabase/read-result';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import {
  type CategoryScope,
  type CategoryWithHidden,
  categoryRowSchema,
} from './schema';

export async function getCategoryOptions(
  scope: CategoryScope,
  currentId?: string | null,
): Promise<CategoryWithHidden[]> {
  const categories = await getAllCategories();

  return categories.filter(
    (category) =>
      category.entity_scope === scope &&
      (!category.hidden || category.id === currentId),
  );
}

export async function getAllCategories(): Promise<CategoryWithHidden[]> {
  const supabase = await createSupabaseServerClient();

  const [categoriesResult, hiddenResult] = await Promise.all([
    measureServerOperation('categories.list', () =>
      supabase
        .from('categories')
        .select('*')
        .order('entity_scope')
        .order('name'),
    ),

    measureServerOperation('categories.hidden', () =>
      supabase.from('hidden_categories').select('category_id'),
    ),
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
