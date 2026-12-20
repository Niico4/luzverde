import type { CategoryRef } from './schema';

export function withCategory<T extends { category_id: string | null }>(
  row: T,
  categories: ReadonlyMap<string, CategoryRef>,
): T & { category: CategoryRef | null } {
  return {
    ...row,
    category: row.category_id
      ? (categories.get(row.category_id) ?? null)
      : null,
  };
}
