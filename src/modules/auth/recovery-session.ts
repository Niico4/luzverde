import 'server-only';

import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

import { requireAuthRecoverySecret } from '@/config/server-env';
import type { createSupabaseServerClient } from '@/lib/supabase/server';

import { isInvalidCredentialError } from './identity';

export const RECOVERY_COOKIE_NAME = 'luzverde-recovery';
export const RECOVERY_SESSION_TTL = 15 * 60;

type SupabaseServerClient = Awaited<
  ReturnType<typeof createSupabaseServerClient>
>;

const sign = (payload: string) => {
  return createHmac('sha256', requireAuthRecoverySecret())
    .update(payload)
    .digest('hex');
};

export const createRecoverySession = (sessionId: string) => {
  const expiresAt = Date.now() + RECOVERY_SESSION_TTL * 1000;
  const payload = `${sessionId}.${expiresAt}`;

  return `${payload}.${sign(payload)}`;
};

export const checkRecoverySession = async (
  supabase: SupabaseServerClient,
): Promise<'valid' | 'invalid' | 'unavailable'> => {
  const cookieStore = await cookies();
  const value = cookieStore.get(RECOVERY_COOKIE_NAME)?.value;

  if (!value) return 'invalid';

  const parts = value.split('.');

  if (parts.length !== 3) return 'invalid';

  const [sessionId, expiresAt, signature] = parts;

  if (!sessionId || !expiresAt || !signature) return 'invalid';

  const expiration = Number(expiresAt);

  if (
    !Number.isSafeInteger(expiration) ||
    expiration <= Date.now() ||
    !/^[a-f0-9]{64}$/.test(signature)
  ) {
    return 'invalid';
  }

  const expectedSignature = sign(`${sessionId}.${expiresAt}`);

  if (
    !timingSafeEqual(
      Buffer.from(signature, 'hex'),
      Buffer.from(expectedSignature, 'hex'),
    )
  ) {
    return 'invalid';
  }

  try {
    const { data, error } = await supabase.auth.getClaims();
    if (error)
      return isInvalidCredentialError(error) ? 'invalid' : 'unavailable';
    return data?.claims?.session_id === sessionId ? 'valid' : 'invalid';
  } catch {
    return 'unavailable';
  }
};

export const clearRecoverySession = async () => {
  const cookieStore = await cookies();

  cookieStore.delete(RECOVERY_COOKIE_NAME);
};
