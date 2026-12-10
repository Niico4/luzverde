import 'server-only';

import { NextResponse } from 'next/server';

import { getCronSecret, getSupabaseSecretKey } from '@/config/server-env';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { dispatchEmail } from '@/modules/notifications/dispatch';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export const GET = async (request: Request) => {
  const secret = getCronSecret();

  if (!secret) {
    return NextResponse.json(
      { error: 'CRON_SECRET no está configurado correctamente.' },
      { status: 503 },
    );
  }

  const isAuthorized =
    request.headers.get('authorization') === `Bearer ${secret}` ||
    request.headers.get('x-cron-secret') === secret;

  if (!isAuthorized) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
  }

  if (!getSupabaseSecretKey()) {
    return NextResponse.json(
      { error: 'SUPABASE_SECRET_KEY no está configurada correctamente.' },
      { status: 503 },
    );
  }

  const supabase = createSupabaseAdminClient();
  const summary: Record<string, unknown> = {};

  const { data: maintenance, error: maintenanceError } = await supabase.rpc(
    'run_daily_maintenance',
  );

  summary.maintenance = maintenanceError
    ? { error: maintenanceError.message }
    : maintenance;

  const email = await dispatchEmail(supabase).catch(() => ({
    error: 'Error de despacho de correo',
  }));
  const ok = !maintenanceError && !('error' in email);

  return NextResponse.json(
    {
      ok,
      ...summary,
      email,
    },
    { status: ok ? 200 : 503 },
  );
};

export const POST = GET;
