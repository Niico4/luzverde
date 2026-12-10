import { z } from 'zod';

export const oauthProviderSchema = z.enum(['google']);

export type OAuthProvider = z.infer<typeof oauthProviderSchema>;
