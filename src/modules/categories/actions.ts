"use server";

import { revalidatePath } from "next/cache";
import { type ActionState, actionError, actionSuccess, fieldErrorsFrom } from "@/lib/action-state";
import { toUserMessage } from "@/lib/errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { categorySchema } from "./schema";

export async function createCategoryAction(input: unknown): Promise<ActionState> {
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return actionError("Revisa los datos.", fieldErrorsFrom(parsed.error));
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("create_category", {
    p_name: parsed.data.name,
    p_entity_scope: parsed.data.entityScope,
  });
  if (error) return actionError(toUserMessage(error));
  revalidatePath("/", "layout");
  return actionSuccess("Categoría creada.");
}

export async function renameCategoryAction(categoryId: string, name: string): Promise<ActionState> {
  const parsed = categorySchema.pick({ name: true }).safeParse({ name });
  if (!parsed.success) return actionError("Revisa el nombre.", fieldErrorsFrom(parsed.error));
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("update_category", {
    p_category_id: categoryId,
    p_name: parsed.data.name,
  });
  if (error) return actionError(toUserMessage(error));
  revalidatePath("/", "layout");
  return actionSuccess("Categoría actualizada.");
}

export async function deleteCategoryAction(categoryId: string): Promise<ActionState> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("delete_category", { p_category_id: categoryId });
  if (error) return actionError(toUserMessage(error));
  revalidatePath("/", "layout");
  return actionSuccess("Categoría eliminada.");
}

export async function setCategoryHiddenAction(
  categoryId: string,
  hidden: boolean,
): Promise<ActionState> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_category_hidden", {
    p_category_id: categoryId,
    p_hidden: hidden,
  });
  if (error) return actionError(toUserMessage(error));
  revalidatePath("/", "layout");
  return actionSuccess(hidden ? "Categoría oculta." : "Categoría visible de nuevo.");
}
