import 'server-only';

import { NextResponse } from 'next/server';

import { getCronSecret, getSupabaseSecretKey } from '@/config/server-env';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { dispatchChannel } from '@/modules/notifications/dispatch';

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

  const [push, email] = await Promise.allSettled([
    dispatchChannel(supabase, 'push'),
    dispatchChannel(supabase, 'email'),
  ]);

  const ok =
    !maintenanceError &&
    push.status === 'fulfilled' &&
    email.status === 'fulfilled';

  return NextResponse.json(
    {
      ok,
      ...summary,
      push:
        push.status === 'fulfilled'
          ? push.value
          : { error: 'Error de despacho push' },
      email:
        email.status === 'fulfilled'
          ? email.value
          : { error: 'Error de despacho email' },
    },
    { status: ok ? 200 : 503 },
  );
};

export const POST = GET;
