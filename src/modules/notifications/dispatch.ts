import 'server-only';

import type { createSupabaseAdminClient } from '@/lib/supabase/admin';
import type { Tables } from '@/lib/supabase/database.types';

import { getOrigin } from '../auth/origin';
import {
  type EmailResult,
  isEmailConfigured,
  sendEmail,
} from '../emails/email.service';
import { reminderTemplate } from '../emails/templates/reminder.template';
import { welcomeTemplate } from '../emails/templates/welcome.template';
import { emailAuthorizationSchema } from './schema';

type Client = ReturnType<typeof createSupabaseAdminClient>;
type Delivery = Tables<'notification_deliveries'>;
type DeliveryKind = 'notification' | 'welcome_email';

type DeliveryResult =
  | EmailResult
  | { kind: 'skipped' }
  | { kind: 'lease_lost' };

interface DispatchOptions {
  deliveryKind?: DeliveryKind;
  userId?: string;
}

const BATCH_SIZE = 5;
const MAX_BATCHES = 12;
const BATCH_START_BUDGET_MS = 120_000;
async function finishDelivery(
  db: Client,
  id: string,
  lease: string,
  result: EmailResult,
) {
  await db
    .rpc('finish_notification_delivery', {
      p_id: id,
      p_lease: lease,
      p_accepted: result.kind === 'accepted',
      p_retry: result.kind === 'failed' && result.retry,
      p_uncertain: result.kind === 'uncertain',
      p_error: result.kind === 'accepted' ? '' : result.reason,
    })
    .throwOnError();
  return result;
}

async function processDelivery(
  db: Client,
  job: Delivery,
): Promise<DeliveryResult> {
  const lease = job.lease;
  if (!lease) throw new Error('Falta la reserva del envío.');

  let origin: string;
  try {
    origin = getOrigin();
  } catch {
    return finishDelivery(db, job.id, lease, {
      kind: 'failed',
      reason: 'Origen de correo no disponible',
      retry: true,
    });
  }

  // Do not clear the lease on a failed RPC or invalid response: authorization
  // may already have committed. The reservation reaper resolves that case.
  const { data } = await db
    .rpc('authorize_email_delivery', { p_id: job.id, p_lease: lease })
    .throwOnError();
  const authorization = emailAuthorizationSchema.parse(data);
  if (authorization.status !== 'authorized')
    return { kind: authorization.status };

  let result: EmailResult;
  try {
    const event = job.event_type;
    const email =
      job.delivery_kind === 'welcome_email'
        ? welcomeTemplate(origin)
        : event && authorization.notificationIds.length > 0
          ? reminderTemplate(
              origin,
              event,
              authorization.notificationIds.length,
            )
          : null;
    if (!email) throw new Error('Entrega autorizada sin datos del mensaje.');
    result = await sendEmail({
      ...email,
      to: job.destination,
      deliveryId: job.id,
    });
  } catch {
    result = {
      kind: 'uncertain',
      reason: 'No fue posible determinar el resultado del envío',
    };
  }

  return finishDelivery(db, job.id, lease, result);
}

export async function dispatchEmail(db: Client, options: DispatchOptions = {}) {
  if (!isEmailConfigured()) {
    return { configured: false as const };
  }

  const startedAt = performance.now();

  let processed = 0;
  let accepted = 0;
  let skipped = 0;
  let leaseLost = 0;
  let failed = 0;
  let uncertain = 0;

  for (let batch = 0; batch < MAX_BATCHES; batch++) {
    if (performance.now() - startedAt >= BATCH_START_BUDGET_MS) {
      break;
    }

    const { data: jobs } = await db
      .rpc('claim_notification_deliveries', {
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

        case 'lease_lost':
          leaseLost++;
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
        `No se pudieron procesar o finalizar ${errors.length} entregas de correo.`,
      );
    }

    if (jobs.length < BATCH_SIZE) break;
  }

  return {
    configured: true as const,
    processed,
    accepted,
    skipped,
    leaseLost,
    failed,
    uncertain,
  };
}
