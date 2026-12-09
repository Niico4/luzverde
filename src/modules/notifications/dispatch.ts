import 'server-only';

import { sendNotification, setVapidDetails } from 'web-push';

import type { createSupabaseAdminClient } from '@/lib/supabase/admin';
import type { Tables } from '@/lib/supabase/database.types';

import { pushSubscriptionSchema } from './schema';

type Client = ReturnType<typeof createSupabaseAdminClient>;
type Delivery = Tables<'notification_deliveries'>;
type Channel = 'email' | 'push';

type DeliveryResult =
  | { kind: 'accepted' }
  | { kind: 'skipped'; reason: string }
  | { kind: 'failed'; reason: string; retry: boolean };

const BATCH_SIZE = 5;
const MAX_BATCHES = 12;
const REQUEST_TIMEOUT_MS = 15_000;

const isRetryableStatus = (status: number): boolean =>
  status === 408 || status === 425 || status === 429 || status >= 500;

const getStatusCode = (error: unknown): number | null => {
  if (
    error &&
    typeof error === 'object' &&
    'statusCode' in error &&
    typeof error.statusCode === 'number'
  ) {
    return error.statusCode;
  }

  return null;
};

async function deliverEmail(
  db: Client,
  job: Delivery,
  title: string,
  body: string,
): Promise<DeliveryResult> {
  const { data, error } = await db.auth.admin.getUserById(job.user_id);

  if (error) throw error;

  if (data.user?.email !== job.destination) {
    return {
      kind: 'skipped',
      reason: 'Dirección modificada',
    };
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    redirect: 'error',

    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Idempotency-Key': job.id,
    },

    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: job.destination,
      subject: title,
      text: body,
    }),
  });

  if (response.ok) {
    return { kind: 'accepted' };
  }

  if (response.status === 409) {
    const error: unknown = await response.json().catch(() => null);

    const name =
      error && typeof error === 'object' && 'name' in error ? error.name : null;

    const invalidRequest = name === 'invalid_idempotent_request';

    return {
      kind: 'failed',
      reason: invalidRequest
        ? 'Resend: solicitud idempotente incompatible'
        : 'Resend: conflicto de idempotencia',
      retry: !invalidRequest,
    };
  }

  return {
    kind: 'failed',
    reason: `Resend HTTP ${response.status}`,
    retry: isRetryableStatus(response.status),
  };
}

async function deliverPush(
  db: Client,
  job: Delivery,
  title: string,
  body: string,
): Promise<DeliveryResult> {
  const { data: subscription } = await db
    .from('push_subscriptions')
    .select('endpoint,p256dh,auth')
    .eq('id', job.destination)
    .eq('user_id', job.user_id)
    .maybeSingle()
    .throwOnError();

  if (!subscription) {
    return {
      kind: 'skipped',
      reason: 'Suscripción retirada',
    };
  }

  const parsed = pushSubscriptionSchema.safeParse(subscription);

  if (!parsed.success) {
    return {
      kind: 'failed',
      reason: 'Suscripción push no autorizada o inválida',
      retry: false,
    };
  }

  const { endpoint, p256dh, auth } = parsed.data;

  try {
    await sendNotification(
      {
        endpoint: new URL(endpoint).href,
        keys: { p256dh, auth },
      },
      JSON.stringify({
        title,
        body,
        url: '/notifications',
        tag: job.id,
      }),
      {
        timeout: REQUEST_TIMEOUT_MS,
        topic: job.id.replaceAll('-', ''),
      },
    );

    return { kind: 'accepted' };
  } catch (error) {
    const status = getStatusCode(error);

    if (status === 404 || status === 410) {
      await db
        .from('push_subscriptions')
        .delete()
        .eq('id', job.destination)
        .eq('user_id', job.user_id)
        .eq('endpoint', endpoint)
        .eq('p256dh', p256dh)
        .eq('auth', auth)
        .throwOnError();

      return {
        kind: 'skipped',
        reason: 'Suscripción caducada',
      };
    }

    if (status !== null) {
      return {
        kind: 'failed',
        reason: `Web Push HTTP ${status}`,
        retry: isRetryableStatus(status),
      };
    }

    throw error;
  }
}

async function deliver(db: Client, job: Delivery): Promise<DeliveryResult> {
  const { data: preferences } = await db
    .from('notification_preferences')
    .select('push_enabled,email_enabled')
    .eq('user_id', job.user_id)
    .maybeSingle()
    .throwOnError();

  const isEmail = job.channel === 'email';

  const enabled = isEmail
    ? preferences?.email_enabled
    : preferences?.push_enabled;

  if (!enabled) {
    return {
      kind: 'skipped',
      reason: 'Canal deshabilitado',
    };
  }

  const title = 'Recordatorios de LuzVerde';

  const body = `Tienes ${job.notification_ids.length} aviso(s) del ${job.business_day}. Abre LuzVerde para revisar el detalle.`;

  return isEmail
    ? deliverEmail(db, job, title, body)
    : deliverPush(db, job, title, body);
}

async function processDelivery(
  db: Client,
  job: Delivery,
): Promise<DeliveryResult> {
  const lease = job.lease;

  if (!lease) {
    throw new Error('Falta la reserva del envío.');
  }

  let result: DeliveryResult;

  try {
    result = await deliver(db, job);
  } catch (error) {
    console.error('Error inesperado al procesar una entrega.', {
      deliveryId: job.id,
      channel: job.channel,
      error: error instanceof Error ? error.name : 'UnknownError',
    });

    result = {
      kind: 'failed',
      reason: 'Error inesperado de red, proveedor o base de datos',
      retry: true,
    };
  }

  await db
    .rpc('finish_notification_delivery', {
      p_id: job.id,
      p_lease: lease,
      p_accepted: result.kind === 'accepted',
      p_retry: result.kind === 'failed' && result.retry,
      p_error: result.kind === 'accepted' ? '' : result.reason,
    })
    .throwOnError();

  return result;
}

export async function dispatchChannel(db: Client, channel: Channel) {
  if (channel === 'push') {
    const { VAPID_PRIVATE_KEY, NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_SUBJECT } =
      process.env;

    if (!VAPID_PRIVATE_KEY || !NEXT_PUBLIC_VAPID_PUBLIC_KEY || !VAPID_SUBJECT) {
      return { configured: false as const };
    }

    setVapidDetails(
      VAPID_SUBJECT,
      NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      VAPID_PRIVATE_KEY,
    );
  } else if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
    return { configured: false as const };
  }

  let processed = 0;
  let accepted = 0;
  let skipped = 0;
  let failed = 0;

  for (let batch = 0; batch < MAX_BATCHES; batch++) {
    const { data: jobs } = await db
      .rpc('claim_notification_deliveries', {
        p_channel: channel,
        p_limit: BATCH_SIZE,
      })
      .throwOnError();

    if (!jobs.length) break;

    const results = await Promise.allSettled(
      jobs.map((job) => processDelivery(db, job)),
    );

    const errors: unknown[] = [];

    for (const result of results) {
      if (result.status === 'rejected') {
        errors.push(result.reason);
        continue;
      }

      processed++;

      switch (result.value.kind) {
        case 'accepted':
          accepted++;
          break;

        case 'skipped':
          skipped++;
          break;

        case 'failed':
          failed++;
          break;
      }
    }

    if (errors.length > 0) {
      throw new AggregateError(
        errors,
        `No se pudieron finalizar ${errors.length} entregas del canal ${channel}.`,
      );
    }

    if (jobs.length < BATCH_SIZE) break;
  }

  return {
    configured: true as const,
    processed,
    accepted,
    skipped,
    failed,
  };
}
