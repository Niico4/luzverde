import 'server-only';

import { z } from 'zod';

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) => (value === '' ? undefined : value),
    schema.optional(),
  );

// Application

const serverEnvSchema = z.object({
  APP_URL: optional(z.string().url()),
  NEXT_PUBLIC_APP_URL: optional(z.string().url()),
  OAUTH_PROVIDERS: optional(z.string()),
});

// Secrets

const supabaseSecretKeySchema = z.string().startsWith('sb_secret_');
const cronSecretSchema = z.string().min(16);
const recoverySecretSchema = z.string().min(32);

// SMTP

const smtpEnvSchema = z.object({
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().int().min(1).max(65_535),
  SMTP_SECURE: z.enum(['true', 'false']).default('false'),
  SMTP_REQUIRE_TLS: z.enum(['true', 'false']).default('true'),
  SMTP_USER: optional(z.string().min(1)),
  SMTP_PASSWORD: optional(z.string().min(1)),
  EMAIL_FROM: z.string().min(1),
  EMAIL_MESSAGE_ID_DOMAIN: z.string().regex(/^[a-z0-9.-]+$/i),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export const getServerEnv = (): ServerEnv => {
  return serverEnvSchema.parse(process.env);
};

export const getSupabaseSecretKey = (): string | null => {
  const parsed = supabaseSecretKeySchema.safeParse(
    process.env.SUPABASE_SECRET_KEY,
  );

  return parsed.success ? parsed.data : null;
};

export const requireSupabaseSecretKey = (): string => {
  const secret = getSupabaseSecretKey();

  if (!secret) {
    throw new Error('SUPABASE_SECRET_KEY is missing or invalid.');
  }

  return secret;
};

export const getCronSecret = (): string | null => {
  const parsed = cronSecretSchema.safeParse(process.env.CRON_SECRET);

  return parsed.success ? parsed.data : null;
};

export const requireAuthRecoverySecret = (): string => {
  const parsed = recoverySecretSchema.safeParse(
    process.env.AUTH_RECOVERY_SECRET,
  );

  if (!parsed.success) {
    throw new Error('AUTH_RECOVERY_SECRET is missing or invalid.');
  }

  return parsed.data;
};

export const getSmtpEnv = () => {
  const parsed = smtpEnvSchema.safeParse(process.env);

  if (!parsed.success) return null;

  const env = parsed.data;

  const secure = env.SMTP_SECURE === 'true';
  const requireTLS = env.SMTP_REQUIRE_TLS === 'true';

  const isLoopback = ['localhost', '127.0.0.1', '::1'].includes(env.SMTP_HOST);

  if (Boolean(env.SMTP_USER) !== Boolean(env.SMTP_PASSWORD)) {
    return null;
  }

  if (!secure && !requireTLS && (!isLoopback || env.SMTP_USER)) {
    return null;
  }

  return {
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure,
    requireTLS: !secure && requireTLS,
    from: env.EMAIL_FROM,
    messageIdDomain: env.EMAIL_MESSAGE_ID_DOMAIN,
    auth:
      env.SMTP_USER && env.SMTP_PASSWORD
        ? {
            user: env.SMTP_USER,
            pass: env.SMTP_PASSWORD,
          }
        : undefined,
  };
};

const linearConfigSchema = z.object({
  apiKey: z.string().trim().min(1),
  teamId: z.uuid(),
  projectId: z.uuid(),
  triageStateId: z.uuid(),
  feedbackLabelId: z.uuid(),
  bugLabelId: z.uuid(),
  featureLabelId: z.uuid(),
});

export type LinearFeedbackConfig = z.infer<typeof linearConfigSchema>;

export const isLinearFeedbackEnabled = () =>
  process.env.LINEAR_FEEDBACK_ENABLED === 'true';

export const getLinearFeedbackConfig = (): LinearFeedbackConfig => {
  const parsed = linearConfigSchema.safeParse({
    apiKey: process.env.LINEAR_API_KEY,
    teamId: process.env.LINEAR_TEAM_ID,
    projectId: process.env.LINEAR_PROJECT_ID,
    triageStateId: process.env.LINEAR_TRIAGE_STATE_ID,
    feedbackLabelId: process.env.LINEAR_FEEDBACK_LABEL_ID,
    bugLabelId: process.env.LINEAR_BUG_LABEL_ID,
    featureLabelId: process.env.LINEAR_FEATURE_LABEL_ID,
  });

  if (!parsed.success) {
    throw new Error('INVALID_LINEAR_FEEDBACK_CONFIG');
  }

  return parsed.data;
};
