import { z } from "zod";
import { Constants, type Database } from "@/lib/supabase/database.types";

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Ingresa un nombre.").max(80, "El nombre es muy largo."),
  entityScope: z.enum(["CREDIT", "SIMPLE_ACCOUNT", "INCOME"]),
});

export const categoryRowSchema = z.object({
  id: z.guid(),
  user_id: z.guid().nullable(),
  name: z.string(),
  entity_scope: z.enum(Constants.public.Enums.entity_scope),
  is_system: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
}) satisfies z.ZodType<Database["public"]["Tables"]["categories"]["Row"]>;
