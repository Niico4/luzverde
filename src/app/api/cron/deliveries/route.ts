import 'server-only';

import { NextResponse } from 'next/server';

import { getCronSecret, getSupabaseSecretKey } from '@/config/server-env';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { dispatchEmail } from '@/modules/notifications/dispatch';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 240;

export const POST = async (request: Request) => {
  const secret = getCronSecret();

  if (!secret) {
    return NextResponse.json(
      { error: 'CRON_SECRET no está configurado correctamente.' },
      { status: 503 },
    );
  }

  if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
  }

  if (!getSupabaseSecretKey()) {
    return NextResponse.json(
      { error: 'SUPABASE_SECRET_KEY no está configurada correctamente.' },
      { status: 503 },
    );
  }

  try {
    const supabase = createSupabaseAdminClient();
    const email = await dispatchEmail(supabase);

    if (!email.configured) {
      return NextResponse.json(
        { error: 'Servicio de correo no configurado.' },
        { status: 503 },
      );
    }

    return NextResponse.json({
      ok: true,
      hasDeliveryFailures: email.failed > 0 || email.uncertain > 0,
      email,
    });
  } catch (error) {
    console.error('Error al procesar entregas pendientes.', {
      name: error instanceof Error ? error.name : 'UnknownError',
    });

    return NextResponse.json(
      { error: 'No se pudieron procesar las entregas.' },
      { status: 503 },
    );
  }
};
