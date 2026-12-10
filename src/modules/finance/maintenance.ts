import "server-only";

import { cache } from "react";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export const ensureFreshFinancialState = cache(async () => {
  try {
    const supabase = await createSupabaseServerClient();

    const { error } = await supabase.rpc("refresh_my_financial_state");

    if (error) {
      console.error("No se pudo actualizar el estado financiero.", {
        code: error.code,
      });
    }
  } catch {
    console.error("Fallo inesperado durante el mantenimiento financiero.");
  }
});
