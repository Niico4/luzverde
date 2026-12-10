import 'server-only';

import nodemailer from 'nodemailer';

import { getSmtpEnv } from '@/config/server-env';

interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  deliveryId: string;
}

export type EmailResult =
  | { kind: 'accepted' }
  | { kind: 'failed'; reason: string; retry: boolean }
  | { kind: 'uncertain'; reason: string };

interface SmtpError {
  code?: string;
  originalCode?: string;
  command?: string;
  responseCode?: number;
  timeoutType?: string;
}

const CONNECTION_TIMEOUT_MS = 15_000;
const SOCKET_TIMEOUT_MS = 30_000;
const SEND_TIMEOUT_MS = 45_000;

const resolveEmailError = (error: unknown): EmailResult => {
  const smtp: SmtpError = error && typeof error === 'object' ? error : {};

  const { code, originalCode, responseCode, timeoutType } = smtp;

  if (
    typeof responseCode === 'number' &&
    responseCode >= 400 &&
    responseCode < 600
  ) {
    return {
      kind: 'failed',
      reason: `SMTP ${responseCode}`,
      retry: responseCode < 500,
    };
  }

  if (
    code === 'EDNS' ||
    code === 'ECONNREFUSED' ||
    originalCode === 'ECONNREFUSED' ||
    timeoutType === 'CONNECT_TIMEOUT' ||
    timeoutType === 'GREETING_TIMEOUT' ||
    timeoutType === 'UPGRADE_TIMEOUT'
  ) {
    return {
      kind: 'failed',
      reason: 'Servidor SMTP no disponible',
      retry: true,
    };
  }

  if (
    code === 'EAUTH' ||
    code === 'ENOAUTH' ||
    code === 'ECONFIG' ||
    code === 'ETLS' ||
    code === 'EENVELOPE'
  ) {
    return {
      kind: 'failed',
      reason: `SMTP ${code}`,
      retry: false,
    };
  }

  return {
    kind: 'uncertain',
    reason: 'No fue posible confirmar el resultado del envío SMTP',
  };
};

export const isEmailConfigured = (): boolean => getSmtpEnv() !== null;

export const sendEmail = async (
  message: EmailMessage,
): Promise<EmailResult> => {
  const config = getSmtpEnv();

  if (!config) {
    return {
      kind: 'failed',
      reason: 'Servicio de correo no configurado',
      retry: true,
    };
  }

  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    requireTLS: config.requireTLS,
    auth: config.auth,
    pool: false,
    connectionTimeout: CONNECTION_TIMEOUT_MS,
    greetingTimeout: CONNECTION_TIMEOUT_MS,
    socketTimeout: SOCKET_TIMEOUT_MS,
    disableFileAccess: true,
    disableUrlAccess: true,
  });

  try {
    const result = await transporter.sendMail({
      from: config.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
      messageId: `<${message.deliveryId}@${config.messageIdDomain}>`,
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });

    if (result.accepted.length > 0) {
      return { kind: 'accepted' };
    }

    return {
      kind: 'uncertain',
      reason: 'El servidor no confirmó la aceptación del correo',
    };
  } catch (error) {
    return resolveEmailError(error);
  }
};
