import { z } from 'zod';

export const feedbackTypeSchema = z.enum(['bug', 'suggestion', 'other']);

export const feedbackAreaSchema = z.enum([
  'dashboard',
  'obligations',
  'credits',
  'accounts',
  'incomes',
  'notifications',
  'settings',
  'other',
]);

export const feedbackSchema = z.object({
  type: feedbackTypeSchema,

  description: z
    .string()
    .trim()
    .min(10, 'Cuéntanos un poco más.')
    .max(2000, 'El comentario es demasiado largo.'),
});

export const submitFeedbackSchema = feedbackSchema.extend({
  requestId: z.uuid(),
  area: feedbackAreaSchema,
});

export type FeedbackType = z.output<typeof feedbackTypeSchema>;

export type FeedbackArea = z.output<typeof feedbackAreaSchema>;

export type FeedbackInput = z.input<typeof feedbackSchema>;

export type FeedbackOutput = z.output<typeof feedbackSchema>;
