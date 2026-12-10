import 'server-only';

import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

import { requireAuthRecoverySecret } from '@/config/server-env';
import type { createSupabaseServerClient } from '@/lib/supabase/server';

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

export const hasRecoverySession = async (
  supabase: SupabaseServerClient,
): Promise<boolean> => {
  const cookieStore = await cookies();
  const value = cookieStore.get(RECOVERY_COOKIE_NAME)?.value;

  if (!value) return false;

  const parts = value.split('.');

  if (parts.length !== 3) return false;

  const [sessionId, expiresAt, signature] = parts;

  if (!sessionId || !expiresAt || !signature) return false;

  const expiration = Number(expiresAt);

  if (
    !Number.isSafeInteger(expiration) ||
    expiration <= Date.now() ||
    !/^[a-f0-9]{64}$/.test(signature)
  ) {
    return false;
  }

  const expectedSignature = sign(`${sessionId}.${expiresAt}`);

  if (
    !timingSafeEqual(
      Buffer.from(signature, 'hex'),
      Buffer.from(expectedSignature, 'hex'),
    )
  ) {
    return false;
  }

  const { data, error } = await supabase.auth.getClaims();

  if (error || !data?.claims) return false;

  return data.claims.session_id === sessionId;
};

export const clearRecoverySession = async () => {
  const cookieStore = await cookies();

  cookieStore.delete(RECOVERY_COOKIE_NAME);
};
