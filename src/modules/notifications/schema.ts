import { z } from 'zod';

import { Constants, type Database } from '@/lib/supabase/database.types';
import { moneyText } from '@/modules/finance/validation';

export const notificationIdSchema = z.guid();

export const notificationPreferencesSchema = z.object({
  emailEnabled: z.boolean(),
});

export const notificationRowSchema = z.object({
  id: notificationIdSchema,
  user_id: z.guid(),
  installment_id: z.guid().nullable(),
  simple_account_id: z.guid().nullable(),
  due_revision: z.number().int().positive(),

  notification_type: z.enum(Constants.public.Enums.notification_type),

  title: z.string(),
  message: z.string(),
  details: z.json().refine((value) => value !== null),

  is_read: z.boolean(),
  read_at: z.string().nullable(),

  email_sent_at: z.string().nullable(),
  email_error: z.string().nullable(),

  created_at: z.string(),
}) satisfies z.ZodType<
  Omit<
    Database['public']['Tables']['notifications']['Row'],
    'enqueue_notification'
  >
>;

export const notificationWithAmountSchema = notificationRowSchema.extend({
  amount_decimal: moneyText.nullable(),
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

export type NotificationPreferencesInput = z.input<
  typeof notificationPreferencesSchema
>;

export type NotificationPreferencesOutput = z.output<
  typeof notificationPreferencesSchema
>;

export type NotificationRow = z.output<typeof notificationRowSchema>;

export type NotificationWithAmount = z.output<
  typeof notificationWithAmountSchema
>;

export type NotificationHistory = z.output<typeof notificationHistorySchema>;

export type NotificationGroup = NotificationHistory['groups'][number];

export type NotificationType = NotificationRow['notification_type'];

export const emailAuthorizationSchema = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('authorized'),
    notificationIds: z.array(notificationIdSchema),
  }),
  z.object({
    status: z.literal('skipped'),
    reason: z.enum([
      'preferences_disabled',
      'recipient_changed',
      'email_unconfirmed',
      'no_current_notifications',
    ]),
  }),
  z.object({ status: z.literal('lease_lost') }),
]);
