import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { isEmailConfigured, sendEmail } from './email.service';

const { createTransport, sendMail } = vi.hoisted(() => ({
  createTransport: vi.fn(),
  sendMail: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('nodemailer', () => ({
  default: {
    createTransport,
  },
}));

const message = {
  to: 'user@example.com',
  subject: 'Bienvenido a LuzVerde',
  text: 'Menos pendientes en tu cabeza.',
  html: '<p>Menos pendientes en tu cabeza.</p>',
  deliveryId: '550e8400-e29b-41d4-a716-446655440000',
} satisfies Parameters<typeof sendEmail>[0];

beforeEach(() => {
  vi.resetAllMocks();

  vi.stubEnv('SMTP_HOST', '127.0.0.1');
  vi.stubEnv('SMTP_PORT', '54325');
  vi.stubEnv('SMTP_SECURE', 'false');
  vi.stubEnv('SMTP_REQUIRE_TLS', 'false');
  vi.stubEnv('SMTP_USER', '');
  vi.stubEnv('SMTP_PASSWORD', '');
  vi.stubEnv('EMAIL_FROM', 'LuzVerde <hola@luzverde.test>');
  vi.stubEnv('EMAIL_MESSAGE_ID_DOMAIN', 'luzverde.test');

  createTransport.mockReturnValue({ sendMail });

  sendMail.mockResolvedValue({
    accepted: [message.to],
    rejected: [],
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('isEmailConfigured', () => {
  it('accepts a valid local SMTP configuration', () => {
    expect(isEmailConfigured()).toBe(true);
  });

  it('accepts a remote SMTP configuration with STARTTLS', () => {
    vi.stubEnv('SMTP_HOST', 'smtp.example.com');
    vi.stubEnv('SMTP_PORT', '587');
    vi.stubEnv('SMTP_REQUIRE_TLS', 'true');
    vi.stubEnv('SMTP_USER', 'username');
    vi.stubEnv('SMTP_PASSWORD', 'password');

    expect(isEmailConfigured()).toBe(true);
  });

  it('accepts a remote SMTP configuration with implicit TLS', () => {
    vi.stubEnv('SMTP_HOST', 'smtp.example.com');
    vi.stubEnv('SMTP_PORT', '465');
    vi.stubEnv('SMTP_SECURE', 'true');
    vi.stubEnv('SMTP_USER', 'username');
    vi.stubEnv('SMTP_PASSWORD', 'password');

    expect(isEmailConfigured()).toBe(true);
  });

  it.each(['SMTP_HOST', 'SMTP_PORT', 'EMAIL_FROM', 'EMAIL_MESSAGE_ID_DOMAIN'])(
    'rejects a missing %s',
    (name) => {
      vi.stubEnv(name, '');

      expect(isEmailConfigured()).toBe(false);
    },
  );

  it.each(['0', '-1', '65536', '587.5', 'invalid'])(
    'rejects an invalid SMTP port: %s',
    (port) => {
      vi.stubEnv('SMTP_PORT', port);

      expect(isEmailConfigured()).toBe(false);
    },
  );

  it.each(['SMTP_SECURE', 'SMTP_REQUIRE_TLS'])(
    'rejects an invalid boolean value for %s',
    (name) => {
      vi.stubEnv(name, 'invalid');

      expect(isEmailConfigured()).toBe(false);
    },
  );

  it('rejects an invalid message ID domain', () => {
    vi.stubEnv('EMAIL_MESSAGE_ID_DOMAIN', 'invalid domain');

    expect(isEmailConfigured()).toBe(false);
  });

  it('rejects a username without a password', () => {
    vi.stubEnv('SMTP_USER', 'username');

    expect(isEmailConfigured()).toBe(false);
  });

  it('rejects a password without a username', () => {
    vi.stubEnv('SMTP_PASSWORD', 'password');

    expect(isEmailConfigured()).toBe(false);
  });

  it('rejects remote SMTP connections without required TLS', () => {
    vi.stubEnv('SMTP_HOST', 'smtp.example.com');

    expect(isEmailConfigured()).toBe(false);
  });

  it('rejects authentication without required TLS', () => {
    vi.stubEnv('SMTP_USER', 'username');
    vi.stubEnv('SMTP_PASSWORD', 'password');

    expect(isEmailConfigured()).toBe(false);
  });

  it('requires TLS by default', () => {
    vi.stubEnv('SMTP_HOST', 'smtp.example.com');
    vi.stubEnv('SMTP_SECURE', undefined);
    vi.stubEnv('SMTP_REQUIRE_TLS', undefined);

    expect(isEmailConfigured()).toBe(true);
  });

  it('does not create an SMTP connection', () => {
    isEmailConfigured();

    expect(createTransport).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
  });
});

describe('sendEmail', () => {
  it('returns a retryable failure when SMTP is not configured', async () => {
    vi.stubEnv('SMTP_HOST', '');

    await expect(sendEmail(message)).resolves.toEqual({
      kind: 'failed',
      reason: 'Servicio de correo no configurado',
      retry: true,
    });

    expect(createTransport).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('creates a transport with the expected local configuration', async () => {
    await sendEmail(message);

    expect(createTransport).toHaveBeenCalledExactlyOnceWith({
      host: '127.0.0.1',
      port: 54325,
      secure: false,
      requireTLS: false,
      auth: undefined,
      pool: false,
      connectionTimeout: 15_000,
      greetingTimeout: 15_000,
      socketTimeout: 30_000,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
  });

  it('configures remote SMTP authentication using environment variables', async () => {
    vi.stubEnv('SMTP_HOST', 'smtp.example.com');
    vi.stubEnv('SMTP_PORT', '587');
    vi.stubEnv('SMTP_REQUIRE_TLS', 'true');
    vi.stubEnv('SMTP_USER', 'username');
    vi.stubEnv('SMTP_PASSWORD', 'password');

    await sendEmail(message);

    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: 'smtp.example.com',
        port: 587,
        secure: false,
        requireTLS: true,
        auth: {
          user: 'username',
          pass: 'password',
        },
      }),
    );
  });

  it('configures implicit TLS without requiring STARTTLS', async () => {
    vi.stubEnv('SMTP_HOST', 'smtp.example.com');
    vi.stubEnv('SMTP_PORT', '465');
    vi.stubEnv('SMTP_SECURE', 'true');
    vi.stubEnv('SMTP_REQUIRE_TLS', 'true');

    await sendEmail(message);

    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        secure: true,
        requireTLS: false,
      }),
    );
  });

  it('sends the expected email content', async () => {
    await sendEmail(message);

    expect(sendMail).toHaveBeenCalledExactlyOnceWith({
      from: 'LuzVerde <hola@luzverde.test>',
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
      messageId: `<${message.deliveryId}@luzverde.test>`,
      signal: expect.any(AbortSignal),
    });
  });

  it('supports emails without HTML content', async () => {
    await sendEmail({
      to: message.to,
      subject: message.subject,
      text: message.text,
      deliveryId: message.deliveryId,
    });

    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        text: message.text,
        html: undefined,
      }),
    );
  });

  it('returns accepted when the server accepts the recipient', async () => {
    await expect(sendEmail(message)).resolves.toEqual({
      kind: 'accepted',
    });
  });

  it('returns uncertain when no recipient acceptance is confirmed', async () => {
    sendMail.mockResolvedValue({
      accepted: [],
      rejected: [],
    });

    await expect(sendEmail(message)).resolves.toEqual({
      kind: 'uncertain',
      reason: 'El servidor no confirmó la aceptación del correo',
    });
  });

  it('preserves the message ID between delivery attempts', async () => {
    await sendEmail(message);
    await sendEmail(message);

    const messageId = `<${message.deliveryId}@luzverde.test>`;

    expect(sendMail).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ messageId }),
    );

    expect(sendMail).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ messageId }),
    );
  });

  it('generates different message IDs for different deliveries', async () => {
    const deliveryId = '550e8400-e29b-41d4-a716-446655440001';

    await sendEmail(message);
    await sendEmail({ ...message, deliveryId });

    expect(sendMail).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        messageId: `<${message.deliveryId}@luzverde.test>`,
      }),
    );

    expect(sendMail).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        messageId: `<${deliveryId}@luzverde.test>`,
      }),
    );
  });
});

describe('sendEmail error handling', () => {
  it.each([421, 450, 451, 452])(
    'returns a retryable failure for SMTP %i',
    async (responseCode) => {
      sendMail.mockRejectedValue({ responseCode });

      await expect(sendEmail(message)).resolves.toEqual({
        kind: 'failed',
        reason: `SMTP ${responseCode}`,
        retry: true,
      });
    },
  );

  it.each([535, 550, 551, 553, 554])(
    'returns a permanent failure for SMTP %i',
    async (responseCode) => {
      sendMail.mockRejectedValue({ responseCode });

      await expect(sendEmail(message)).resolves.toEqual({
        kind: 'failed',
        reason: `SMTP ${responseCode}`,
        retry: false,
      });
    },
  );

  it.each([
    { code: 'EDNS' },
    { code: 'ECONNREFUSED' },
    { code: 'ESOCKET', originalCode: 'ECONNREFUSED' },
    { code: 'ETIMEDOUT', timeoutType: 'CONNECT_TIMEOUT' },
    { code: 'ETIMEDOUT', timeoutType: 'GREETING_TIMEOUT' },
    { code: 'ETIMEDOUT', timeoutType: 'UPGRADE_TIMEOUT' },
  ])('returns a retryable connection failure for %j', async (error) => {
    sendMail.mockRejectedValue(error);

    await expect(sendEmail(message)).resolves.toEqual({
      kind: 'failed',
      reason: 'Servidor SMTP no disponible',
      retry: true,
    });
  });

  it.each(['EAUTH', 'ENOAUTH', 'ECONFIG', 'ETLS', 'EENVELOPE'])(
    'returns a permanent failure for %s',
    async (code) => {
      sendMail.mockRejectedValue({ code });

      await expect(sendEmail(message)).resolves.toEqual({
        kind: 'failed',
        reason: `SMTP ${code}`,
        retry: false,
      });
    },
  );

  it.each([
    { code: 'ECONNECTION', command: 'DATA' },
    { code: 'ESOCKET', originalCode: 'ECONNRESET' },
    { code: 'ETIMEDOUT', timeoutType: 'SOCKET_TIMEOUT' },
    { code: 'ETIMEDOUT' },
    { code: 'EABORT' },
    new Error('Unexpected error'),
    null,
  ])('returns uncertain for an ambiguous failure: %j', async (error) => {
    sendMail.mockRejectedValue(error);

    await expect(sendEmail(message)).resolves.toEqual({
      kind: 'uncertain',
      reason: 'No fue posible confirmar el resultado del envío SMTP',
    });
  });

  it('does not retry internally after a temporary failure', async () => {
    sendMail.mockRejectedValue({ responseCode: 451 });

    await sendEmail(message);

    expect(createTransport).toHaveBeenCalledTimes(1);
    expect(sendMail).toHaveBeenCalledTimes(1);
  });

  it('does not retry internally after an uncertain failure', async () => {
    sendMail.mockRejectedValue({
      code: 'ECONNECTION',
      command: 'DATA',
    });

    await sendEmail(message);

    expect(sendMail).toHaveBeenCalledTimes(1);
  });

  it('does not expose sensitive SMTP error details', async () => {
    sendMail.mockRejectedValue({
      code: 'EAUTH',
      responseCode: 535,
      message: 'Authentication failed with password: secret',
    });

    const result = await sendEmail(message);

    expect(result).toEqual({
      kind: 'failed',
      reason: 'SMTP 535',
      retry: false,
    });

    expect(JSON.stringify(result)).not.toContain('secret');
  });
});
