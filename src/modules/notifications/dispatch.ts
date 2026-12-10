import 'server-only';

import { sendNotification, setVapidDetails } from 'web-push';

import { getWebPushEnv } from '@/config/server-env';
import type { createSupabaseAdminClient } from '@/lib/supabase/admin';
import type { Tables } from '@/lib/supabase/database.types';

import { getOrigin } from '../auth/origin';
import {
  type EmailResult,
  isEmailConfigured,
  sendEmail,
} from '../emails/email.service';
import { welcomeTemplate } from '../emails/templates/welcome.template';
import { pushSubscriptionSchema } from './schema';

type Client = ReturnType<typeof createSupabaseAdminClient>;
type Delivery = Tables<'notification_deliveries'>;
type Channel = 'email' | 'push';
type DeliveryKind = 'notification' | 'welcome_email';

type DeliveryResult = EmailResult | { kind: 'skipped'; reason: string };

type PreparedDelivery =
  | DeliveryResult
  | {
      kind: 'email_ready';
      message: Parameters<typeof sendEmail>[0];
    };

interface DispatchOptions {
  deliveryKind?: DeliveryKind;
  userId?: string;
}

const BATCH_SIZE = 5;
const MAX_BATCHES = 12;
const BATCH_START_BUDGET_MS = 120_000;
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

async function prepareEmail(
  db: Client,
  job: Delivery,
  title: string,
  body: string,
  html?: string,
): Promise<PreparedDelivery> {
  const { data, error } = await db.auth.admin.getUserById(job.user_id);

  if (error) throw error;

  if (data.user?.email !== job.destination) {
    return {
      kind: 'skipped',
      reason: 'Dirección modificada',
    };
  }

  if (!data.user.email_confirmed_at) {
    return {
      kind: 'skipped',
      reason: 'Correo electrónico no confirmado',
    };
  }

  return {
    kind: 'email_ready',
    message: {
      to: job.destination,
      subject: title,
      text: body,
      html,
      deliveryId: job.id,
    },
  };
}

async function deliverEmail(
  db: Client,
  job: Delivery,
  lease: string,
  message: Parameters<typeof sendEmail>[0],
): Promise<EmailResult> {
  const { data: started } = await db
    .rpc('begin_email_delivery', {
      p_id: job.id,
      p_lease: lease,
    })
    .throwOnError();

  if (!started) {
    throw new Error('No se pudo autorizar el envío del correo.');
  }

  try {
    return await sendEmail(message);
  } catch (error) {
    console.error('Error inesperado durante el envío SMTP.', {
      deliveryId: job.id,
      error: error instanceof Error ? error.name : 'UnknownError',
    });

    return {
      kind: 'uncertain',
      reason: 'No fue posible determinar el resultado del envío',
    };
  }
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

async function prepareDelivery(
  db: Client,
  job: Delivery,
): Promise<PreparedDelivery> {
  if (job.delivery_kind === 'welcome_email') {
    const email = welcomeTemplate(getOrigin());

    return prepareEmail(db, job, email.subject, email.text, email.html);
  }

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
    ? prepareEmail(db, job, title, body)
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

  let prepared: PreparedDelivery;

  try {
    prepared = await prepareDelivery(db, job);
  } catch (error) {
    console.error('Error inesperado al preparar una entrega.', {
      deliveryId: job.id,
      channel: job.channel,
      error: error instanceof Error ? error.name : 'UnknownError',
    });

    prepared = {
      kind: 'failed',
      reason: 'Error inesperado al preparar la entrega',
      retry: true,
    };
  }

  const result =
    prepared.kind === 'email_ready'
      ? await deliverEmail(db, job, lease, prepared.message)
      : prepared;

  await db
    .rpc('finish_notification_delivery', {
      p_id: job.id,
      p_lease: lease,
      p_accepted: result.kind === 'accepted',
      p_retry: result.kind === 'failed' && result.retry,
      p_uncertain: result.kind === 'uncertain',
      p_error: result.kind === 'accepted' ? '' : result.reason,
    })
    .throwOnError();

  return result;
}

export async function dispatchChannel(
  db: Client,
  channel: Channel,
  options: DispatchOptions = {},
) {
  if (channel === 'push') {
    const config = getWebPushEnv();

    if (!config) {
      return { configured: false as const };
    }

    setVapidDetails(config.subject, config.publicKey, config.privateKey);
  } else if (!isEmailConfigured()) {
    return { configured: false as const };
  }

  const startedAt = performance.now();

  let processed = 0;
  let accepted = 0;
  let skipped = 0;
  let failed = 0;
  let uncertain = 0;

  for (let batch = 0; batch < MAX_BATCHES; batch++) {
    if (performance.now() - startedAt >= BATCH_START_BUDGET_MS) {
      break;
    }

    const { data: jobs } = await db
      .rpc('claim_notification_deliveries', {
        p_channel: channel,
        p_limit: BATCH_SIZE,
        p_delivery_kind: options.deliveryKind,
        p_user_id: options.userId,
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

        case 'uncertain':
          uncertain++;
          break;
      }
    }

    if (errors.length > 0) {
      throw new AggregateError(
        errors,
        `No se pudieron procesar o finalizar ${errors.length} entregas del canal ${channel}.`,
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
    uncertain,
  };
}
