import "server-only";
import { readResult } from "@/lib/supabase/read-result";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { categoryRowSchema } from "./schema";

export async function getCategoryOptions(
  scope: "CREDIT" | "SIMPLE_ACCOUNT" | "INCOME",
  currentId?: string | null,
) {
  const categories = await getAllCategories();
  return categories.filter(
    (category) =>
      category.entity_scope === scope && (!category.hidden || category.id === currentId),
  );
}

export async function getAllCategories() {
  const supabase = await createSupabaseServerClient();
  const [categoriesResult, hiddenResult] = await Promise.all([
    supabase.from("categories").select("*").order("entity_scope").order("name"),
    supabase.from("hidden_categories").select("category_id"),
  ]);
  const hidden = new Set(
    (readResult(hiddenResult, "cargar las categorías ocultas") ?? []).map((row) => row.category_id),
  );
  return categoryRowSchema
    .array()
    .parse(readResult(categoriesResult, "cargar las categorías"))
    .map((category) => ({
      ...category,
      hidden: hidden.has(category.id),
    }));
}
