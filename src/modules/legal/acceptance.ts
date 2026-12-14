import { z } from 'zod';

export const legalVersions = { terms: '1', privacy: '1' } as const;
export const acceptanceSchema = z.object({
  terms: z.literal(legalVersions.terms),
  privacy: z.literal(legalVersions.privacy),
  adult: z.literal(true),
  accepted: z.literal(true),
  authorized: z.literal(true),
});
export type Acceptance = z.infer<typeof acceptanceSchema>;
