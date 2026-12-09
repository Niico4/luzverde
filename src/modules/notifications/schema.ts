import { z } from 'zod';

import { Constants, type Database } from '@/lib/supabase/database.types';

const allowedPushEndpoint =
  /^https:\/\/(?:fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)+push\.apple\.com|(?:[a-z0-9-]+\.)+notify\.windows\.com)(?::443)?\//i;

const isAllowedPushEndpoint = (value: string): boolean => {
  if (/[\s\\#]/u.test(value) || !allowedPushEndpoint.test(value)) {
    return false;
  }

  for (const character of value) {
    const code = character.charCodeAt(0);

    if (code < 32 || code === 127) {
      return false;
    }
  }

  try {
    const url = new URL(value);

    return (
      url.protocol === 'https:' &&
      url.port === '' &&
      url.username === '' &&
      url.password === '' &&
      url.hash === ''
    );
  } catch {
    return false;
  }
};

export const notificationIdSchema = z.guid();

export const toggleNotificationSchema = z.object({
  pushEnabled: z.boolean(),
  emailEnabled: z.boolean(),
});

export const pushEndpointSchema = z
  .string()
  .min(1)
  .max(4096)
  .refine(isAllowedPushEndpoint, {
    error: 'Endpoint push no autorizado.',
  });

export const pushSubscriptionSchema = z.object({
  endpoint: pushEndpointSchema,

  p256dh: z
    .string()
    .length(87)
    .regex(/^[A-Za-z0-9_-]+$/),

  auth: z
    .string()
    .length(22)
    .regex(/^[A-Za-z0-9_-]+$/),
});

export const registerPushSubscriptionSchema = pushSubscriptionSchema.extend({
  userAgent: z.string().max(1024),
});

export const removePushSubscriptionSchema = z.string().min(1).max(4096);

export const notificationRowSchema = z.object({
  id: notificationIdSchema,
  user_id: z.guid(),
  installment_id: z.guid().nullable(),
  simple_account_id: z.guid().nullable(),

  notification_type: z.enum(Constants.public.Enums.notification_type),

  title: z.string(),
  message: z.string(),
  details: z.json().refine((value) => value !== null),

  is_read: z.boolean(),
  read_at: z.string().nullable(),

  push_sent_at: z.string().nullable(),
  email_sent_at: z.string().nullable(),

  push_error: z.string().nullable(),
  email_error: z.string().nullable(),

  created_at: z.string(),
}) satisfies z.ZodType<
  Omit<
    Database['public']['Tables']['notifications']['Row'],
    'enqueue_notification'
  >
>;

export const notificationWithAmountSchema = notificationRowSchema.extend({
  amount_decimal: z
    .string()
    .regex(/^\d+(?:\.\d{1,2})?$/)
    .nullable(),
});

export const notificationHistorySchema = z.object({
  groups: z.array(
    z.object({
      day: z.iso.date(),
      notification_type: notificationRowSchema.shape.notification_type,
      items: z.array(notificationWithAmountSchema),
    }),
  ),

  total: z.number().int().nonnegative(),
  unread: z.number().int().nonnegative(),
});
