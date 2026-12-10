import { z } from 'zod';

import { Constants, type Database } from '@/lib/supabase/database.types';

export const notificationIdSchema = z.guid();

export const toggleNotificationSchema = z.object({
  emailEnabled: z.boolean(),
});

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
