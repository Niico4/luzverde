import { beforeEach, describe, expect, it, vi } from 'vitest';

import { dispatchEmail } from './dispatch';

const {
  sendEmail,
  isEmailConfigured,
  getUserById,
  claimDeliveries,
  beginDelivery,
  finishDelivery,
  getPreferences,
} = vi.hoisted(() => ({
  sendEmail: vi.fn(),
  isEmailConfigured: vi.fn(),
  getUserById: vi.fn(),
  claimDeliveries: vi.fn(),
  beginDelivery: vi.fn(),
  finishDelivery: vi.fn(),
  getPreferences: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('../auth/origin', () => ({
  getOrigin: () => 'https://luzverde.test',
}));

vi.mock('../emails/email.service', () => ({
  sendEmail,
  isEmailConfigured,
}));

const job = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  user_id: '550e8400-e29b-41d4-a716-446655440001',
  lease: '550e8400-e29b-41d4-a716-446655440002',

  delivery_kind: 'welcome_email',
  destination: 'user@example.com',
  notification_ids: [],
  business_day: null,
};

const rpc = vi.fn((name: string) => {
  switch (name) {
    case 'claim_notification_deliveries':
      return { throwOnError: claimDeliveries };

    case 'begin_email_delivery':
      return { throwOnError: beginDelivery };

    case 'finish_notification_delivery':
      return { throwOnError: finishDelivery };

    default:
      throw new Error(`Unexpected RPC: ${name}`);
  }
});

const from = vi.fn((table: string) => {
  if (table !== 'notification_preferences') {
    throw new Error(`Unexpected table: ${table}`);
  }

  return {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockReturnThis(),
    throwOnError: getPreferences,
  };
});

const db = {
  rpc,
  from,
  auth: {
    admin: {
      getUserById,
    },
  },
} as unknown as Parameters<typeof dispatchEmail>[0];

beforeEach(() => {
  vi.resetAllMocks();

  isEmailConfigured.mockReturnValue(true);

  claimDeliveries.mockResolvedValue({ data: [] });
  claimDeliveries.mockResolvedValueOnce({ data: [job] });

  beginDelivery.mockResolvedValue({ data: true });
  finishDelivery.mockResolvedValue({ data: null });

  getUserById.mockResolvedValue({
    data: {
      user: {
        email: job.destination,
        email_confirmed_at: '2026-12-10T00:00:00Z',
      },
    },
    error: null,
  });

  getPreferences.mockResolvedValue({
    data: {
      email_enabled: true,
    },
  });

  sendEmail.mockResolvedValue({ kind: 'accepted' });
});

describe('dispatchEmail configuration', () => {
  it('does not claim deliveries when email is not configured', async () => {
    isEmailConfigured.mockReturnValue(false);

    await expect(dispatchEmail(db)).resolves.toEqual({
      configured: false,
    });

    expect(rpc).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('returns an empty report when no deliveries are available', async () => {
    claimDeliveries.mockReset();
    claimDeliveries.mockResolvedValue({ data: [] });

    await expect(dispatchEmail(db)).resolves.toEqual({
      configured: true,
      processed: 0,
      accepted: 0,
      skipped: 0,
      failed: 0,
      uncertain: 0,
    });

    expect(beginDelivery).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
    expect(finishDelivery).not.toHaveBeenCalled();
  });

  it('forwards delivery kind and user filters', async () => {
    await dispatchEmail(db, {
      deliveryKind: 'welcome_email',
      userId: job.user_id,
    });

    expect(rpc).toHaveBeenCalledWith('claim_notification_deliveries', {
      p_limit: 5,
      p_delivery_kind: 'welcome_email',
      p_user_id: job.user_id,
    });
  });
});

describe('dispatchEmail welcome emails', () => {
  it('processes a welcome email successfully', async () => {
    await expect(dispatchEmail(db)).resolves.toEqual({
      configured: true,
      processed: 1,
      accepted: 1,
      skipped: 0,
      failed: 0,
      uncertain: 0,
    });

    expect(sendEmail).toHaveBeenCalledExactlyOnceWith({
      to: job.destination,
      subject: 'Bienvenido a LuzVerde',
      text: expect.stringContaining('https://luzverde.test/dashboard'),
      html: expect.stringContaining('https://luzverde.test/dashboard'),
      deliveryId: job.id,
    });
  });

  it('does not consult notification preferences for welcome emails', async () => {
    await dispatchEmail(db);

    expect(from).not.toHaveBeenCalled();
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it('authorizes the delivery using its current lease', async () => {
    await dispatchEmail(db);

    expect(rpc).toHaveBeenCalledWith('begin_email_delivery', {
      p_id: job.id,
      p_lease: job.lease,
    });
  });

  it('authorizes the delivery before sending the email', async () => {
    await dispatchEmail(db);

    expect(beginDelivery).toHaveBeenCalledTimes(1);
    expect(sendEmail).toHaveBeenCalledTimes(1);

    expect(beginDelivery).toHaveBeenCalledBefore(sendEmail);
  });

  it('finalizes the delivery after sending the email', async () => {
    await dispatchEmail(db);

    expect(sendEmail).toHaveBeenCalledBefore(finishDelivery);

    expect(rpc).toHaveBeenCalledWith('finish_notification_delivery', {
      p_id: job.id,
      p_lease: job.lease,
      p_accepted: true,
      p_retry: false,
      p_uncertain: false,
      p_error: '',
    });
  });

  it('skips the delivery when the destination has changed', async () => {
    getUserById.mockResolvedValue({
      data: {
        user: {
          email: 'another@example.com',
          email_confirmed_at: '2026-12-10T00:00:00Z',
        },
      },
      error: null,
    });

    await expect(dispatchEmail(db)).resolves.toMatchObject({
      processed: 1,
      skipped: 1,
    });

    expect(beginDelivery).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();

    expect(rpc).toHaveBeenCalledWith('finish_notification_delivery', {
      p_id: job.id,
      p_lease: job.lease,
      p_accepted: false,
      p_retry: false,
      p_uncertain: false,
      p_error: 'Dirección modificada',
    });
  });

  it('skips the delivery when the email is not confirmed', async () => {
    getUserById.mockResolvedValue({
      data: {
        user: {
          email: job.destination,
          email_confirmed_at: null,
        },
      },
      error: null,
    });

    await expect(dispatchEmail(db)).resolves.toMatchObject({
      processed: 1,
      skipped: 1,
    });

    expect(beginDelivery).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();

    expect(rpc).toHaveBeenCalledWith(
      'finish_notification_delivery',
      expect.objectContaining({
        p_retry: false,
        p_uncertain: false,
        p_error: 'Correo electrónico no confirmado',
      }),
    );
  });

  it('skips the delivery when the user no longer exists', async () => {
    getUserById.mockResolvedValue({
      data: { user: null },
      error: null,
    });

    await expect(dispatchEmail(db)).resolves.toMatchObject({
      skipped: 1,
    });

    expect(beginDelivery).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });
});

describe('dispatchEmail notification preferences', () => {
  const notification = {
    ...job,
    delivery_kind: 'notification',
    notification_ids: ['notification-1', 'notification-2'],
    business_day: '2026-12-10',
  };

  beforeEach(() => {
    claimDeliveries.mockReset();
    claimDeliveries.mockResolvedValue({ data: [notification] });
  });

  it('sends reminders when email notifications are enabled', async () => {
    await expect(dispatchEmail(db)).resolves.toMatchObject({
      accepted: 1,
    });

    expect(from).toHaveBeenCalledWith('notification_preferences');

    expect(sendEmail).toHaveBeenCalledWith({
      to: job.destination,
      subject: 'Recordatorios de LuzVerde',
      text: expect.stringContaining('2 aviso(s)'),
      html: undefined,
      deliveryId: job.id,
    });
  });

  it('skips reminders when email notifications are disabled', async () => {
    getPreferences.mockResolvedValue({
      data: {
        email_enabled: false,
      },
    });

    await expect(dispatchEmail(db)).resolves.toMatchObject({
      skipped: 1,
    });

    expect(beginDelivery).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();

    expect(rpc).toHaveBeenCalledWith(
      'finish_notification_delivery',
      expect.objectContaining({
        p_retry: false,
        p_uncertain: false,
        p_error: 'Recordatorios por correo desactivados',
      }),
    );
  });

  it('skips reminders when preferences do not exist', async () => {
    getPreferences.mockResolvedValue({ data: null });

    await expect(dispatchEmail(db)).resolves.toMatchObject({
      skipped: 1,
    });

    expect(sendEmail).not.toHaveBeenCalled();
  });
});

describe('dispatchEmail delivery outcomes', () => {
  it.each([
    {
      retry: true,
      reason: 'Servidor SMTP no disponible',
    },
    {
      retry: false,
      reason: 'SMTP 550',
    },
  ])('preserves the failure retry policy: $retry', async (failure) => {
    sendEmail.mockResolvedValue({
      kind: 'failed',
      ...failure,
    });

    await expect(dispatchEmail(db)).resolves.toMatchObject({
      processed: 1,
      accepted: 0,
      failed: 1,
      uncertain: 0,
    });

    expect(rpc).toHaveBeenCalledWith('finish_notification_delivery', {
      p_id: job.id,
      p_lease: job.lease,
      p_accepted: false,
      p_retry: failure.retry,
      p_uncertain: false,
      p_error: failure.reason,
    });

    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it('finalizes uncertain deliveries without scheduling retries', async () => {
    sendEmail.mockResolvedValue({
      kind: 'uncertain',
      reason: 'No fue posible confirmar el resultado del envío SMTP',
    });

    await expect(dispatchEmail(db)).resolves.toMatchObject({
      processed: 1,
      accepted: 0,
      failed: 0,
      uncertain: 1,
    });

    expect(rpc).toHaveBeenCalledWith('finish_notification_delivery', {
      p_id: job.id,
      p_lease: job.lease,
      p_accepted: false,
      p_retry: false,
      p_uncertain: true,
      p_error: 'No fue posible confirmar el resultado del envío SMTP',
    });

    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it('treats unexpected errors after authorization as uncertain', async () => {
    sendEmail.mockRejectedValue(new Error('Unexpected SMTP failure'));

    await expect(dispatchEmail(db)).resolves.toMatchObject({
      uncertain: 1,
      failed: 0,
    });

    expect(rpc).toHaveBeenCalledWith(
      'finish_notification_delivery',
      expect.objectContaining({
        p_accepted: false,
        p_retry: false,
        p_uncertain: true,
        p_error: 'No fue posible determinar el resultado del envío',
      }),
    );
  });

  it('allows retries for failures before delivery authorization', async () => {
    getUserById.mockRejectedValue(new Error('Database unavailable'));

    await expect(dispatchEmail(db)).resolves.toMatchObject({
      failed: 1,
      uncertain: 0,
    });

    expect(beginDelivery).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();

    expect(rpc).toHaveBeenCalledWith(
      'finish_notification_delivery',
      expect.objectContaining({
        p_accepted: false,
        p_retry: true,
        p_uncertain: false,
        p_error: 'Error inesperado al preparar la entrega',
      }),
    );
  });
});

describe('dispatchEmail lease protection', () => {
  it('does not send or finalize a delivery without a lease', async () => {
    claimDeliveries.mockReset();
    claimDeliveries.mockResolvedValue({
      data: [{ ...job, lease: null }],
    });

    await expect(dispatchEmail(db)).rejects.toBeInstanceOf(AggregateError);

    expect(beginDelivery).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
    expect(finishDelivery).not.toHaveBeenCalled();
  });

  it('does not send when delivery authorization is rejected', async () => {
    beginDelivery.mockResolvedValue({ data: false });

    await expect(dispatchEmail(db)).rejects.toBeInstanceOf(AggregateError);

    expect(sendEmail).not.toHaveBeenCalled();
    expect(finishDelivery).not.toHaveBeenCalled();
  });

  it('does not send or clear the lease when authorization fails', async () => {
    beginDelivery.mockRejectedValue(new Error('Database unavailable'));

    await expect(dispatchEmail(db)).rejects.toBeInstanceOf(AggregateError);

    expect(sendEmail).not.toHaveBeenCalled();
    expect(finishDelivery).not.toHaveBeenCalled();
  });

  it('does not resend when SMTP accepts but finalization fails', async () => {
    finishDelivery.mockRejectedValue(new Error('Database unavailable'));

    await expect(dispatchEmail(db)).rejects.toBeInstanceOf(AggregateError);

    expect(beginDelivery).toHaveBeenCalledTimes(1);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(finishDelivery).toHaveBeenCalledTimes(1);

    expect(rpc).toHaveBeenCalledWith(
      'finish_notification_delivery',
      expect.objectContaining({
        p_accepted: true,
        p_retry: false,
        p_uncertain: false,
      }),
    );
  });

  it('does not retry an uncertain delivery when finalization fails', async () => {
    sendEmail.mockResolvedValue({
      kind: 'uncertain',
      reason: 'Unknown SMTP outcome',
    });

    finishDelivery.mockRejectedValue(new Error('Database unavailable'));

    await expect(dispatchEmail(db)).rejects.toBeInstanceOf(AggregateError);

    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(finishDelivery).toHaveBeenCalledTimes(1);

    expect(rpc).toHaveBeenCalledWith(
      'finish_notification_delivery',
      expect.objectContaining({
        p_retry: false,
        p_uncertain: true,
      }),
    );
  });
});

describe('dispatchEmail batching', () => {
  it('processes multiple batches and aggregates their outcomes', async () => {
    const jobs = Array.from({ length: 6 }, (_, index) => ({
      ...job,
      id: `delivery-${index}`,
      lease: `lease-${index}`,
    }));

    claimDeliveries.mockReset();
    claimDeliveries
      .mockResolvedValueOnce({ data: jobs.slice(0, 5) })
      .mockResolvedValueOnce({ data: jobs.slice(5) });

    sendEmail
      .mockResolvedValueOnce({ kind: 'accepted' })
      .mockResolvedValueOnce({
        kind: 'failed',
        reason: 'SMTP 451',
        retry: true,
      })
      .mockResolvedValueOnce({
        kind: 'uncertain',
        reason: 'Unknown SMTP outcome',
      });

    await expect(dispatchEmail(db)).resolves.toEqual({
      configured: true,
      processed: 6,
      accepted: 4,
      skipped: 0,
      failed: 1,
      uncertain: 1,
    });

    expect(claimDeliveries).toHaveBeenCalledTimes(2);
    expect(beginDelivery).toHaveBeenCalledTimes(6);
    expect(sendEmail).toHaveBeenCalledTimes(6);
    expect(finishDelivery).toHaveBeenCalledTimes(6);
  });

  it('does not claim another batch when the current batch is incomplete', async () => {
    await dispatchEmail(db);

    expect(claimDeliveries).toHaveBeenCalledTimes(1);
  });

  it('never processes more than 12 batches per execution', async () => {
    const jobs = Array.from({ length: 5 }, (_, index) => ({
      ...job,
      id: `delivery-${index}`,
      lease: `lease-${index}`,
    }));

    claimDeliveries.mockReset();
    claimDeliveries.mockResolvedValue({ data: jobs });

    await expect(dispatchEmail(db)).resolves.toMatchObject({
      processed: 60,
      accepted: 60,
    });

    expect(claimDeliveries).toHaveBeenCalledTimes(12);
    expect(sendEmail).toHaveBeenCalledTimes(60);
  });

  it('allows other deliveries in the batch to finish after a failure', async () => {
    claimDeliveries.mockReset();
    claimDeliveries.mockResolvedValue({
      data: [
        job,
        {
          ...job,
          id: 'second-delivery',
          lease: 'second-lease',
        },
      ],
    });

    finishDelivery.mockRejectedValueOnce(new Error('Database unavailable'));

    await expect(dispatchEmail(db)).rejects.toBeInstanceOf(AggregateError);

    expect(sendEmail).toHaveBeenCalledTimes(2);
    expect(finishDelivery).toHaveBeenCalledTimes(2);
    expect(claimDeliveries).toHaveBeenCalledTimes(1);
  });
});
