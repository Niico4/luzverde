import "server-only";
import { NextResponse } from "next/server";
import { getServerEnv } from "@/config/server-env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { dispatchChannel } from "@/modules/notifications/dispatch";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function authorised(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization");
  return header === `Bearer ${secret}` || request.headers.get("x-cron-secret") === secret;
}

export async function GET(request: Request) {
  if (!process.env.CRON_SECRET) {
    return NextResponse.json({ error: "CRON_SECRET no está configurado." }, { status: 503 });
  }
  if (!authorised(request)) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const env = getServerEnv();
  if (!env.SUPABASE_SECRET_KEY) {
    return NextResponse.json(
      { error: "SUPABASE_SECRET_KEY no está configurada." },
      { status: 503 },
    );
  }

  const supabase = createSupabaseAdminClient();
  const summary: Record<string, unknown> = {};

  const { data: maintenance, error: maintenanceError } =
    await supabase.rpc("run_daily_maintenance");
  summary.maintenance = maintenanceError ? { error: maintenanceError.message } : maintenance;

  const [push, email] = await Promise.allSettled([
    dispatchChannel(supabase, "push"),
    dispatchChannel(supabase, "email"),
  ]);
  const ok = !maintenanceError && push.status === "fulfilled" && email.status === "fulfilled";
  return NextResponse.json(
    {
      ok,
      ...summary,
      push: push.status === "fulfilled" ? push.value : { error: "Error de despacho push" },
      email: email.status === "fulfilled" ? email.value : { error: "Error de despacho email" },
    },
    { status: ok ? 200 : 503 },
  );
}

export const POST = GET;
