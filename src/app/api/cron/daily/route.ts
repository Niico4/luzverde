import 'server-only';

import { NextResponse } from 'next/server';
import { z } from 'zod';

import { getCronSecret, getSupabaseSecretKey } from '@/config/server-env';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const runFields = { run_id: z.uuid(), date: z.iso.date() };
const count = z.number().int().nonnegative();
const maintenanceResult = z.discriminatedUnion('status', [
  z.strictObject({
    ...runFields,
    status: z.literal('success'),
    installments_overdue: count,
    accounts_overdue: count,
    incomes_generated: count,
    notifications_created: count,
  }),
  z.strictObject({
    ...runFields,
    status: z.literal('failed'),
    code: z.literal('MAINTENANCE_FAILED'),
  }),
]);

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

  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase.rpc('run_daily_maintenance');
    const result = maintenanceResult.safeParse(error ? null : data);

    if (result.success) {
      const maintenance = result.data;
      if (maintenance.status === 'success') {
        return NextResponse.json({ ok: true, maintenance });
      }
      return NextResponse.json(
        {
          ok: false,
          maintenance: {
            ...maintenance,
            error: 'No se pudo completar el mantenimiento.',
          },
        },
        { status: 503 },
      );
    }
  } catch {
    // A transport failure does not establish whether the transaction committed.
  }
  return NextResponse.json(
    {
      ok: false,
      maintenance: {
        code: 'MAINTENANCE_UNAVAILABLE',
        error: 'No se pudo confirmar el mantenimiento.',
      },
    },
    { status: 503 },
  );
};

export const POST = GET;
