import 'server-only';
import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';

import { requireAuthRecoverySecret } from '@/config/server-env';
import { legalVersions } from '@/modules/legal/acceptance';

export const registrationCookie = 'lv-google-registration';
export const registrationPath = '/auth/google-registration';
export const digest = (value: string) =>
  createHash('sha256').update(value).digest('base64url');
const signature = (value: string) =>
  createHmac('sha256', requireAuthRecoverySecret())
    .update(
      `google-registration:${legalVersions.terms}:${legalVersions.privacy}:${value}`,
    )
    .digest('hex');
export function issueRegistration() {
  const verifier = randomBytes(32).toString('base64url');
  const payload = `${verifier}.${Date.now() + 600000}`;
  return { verifier, cookie: `${payload}.${signature(payload)}` };
}
export function verifyRegistration(cookie: string, state: string | null) {
  const [verifier, expires, mac, ...extra] = cookie.split('.');
  if (
    extra.length ||
    !verifier ||
    !expires ||
    !mac ||
    !/^[0-9a-f]{64}$/.test(mac) ||
    Number(expires) <= Date.now() ||
    state !== digest(`state:${verifier}`)
  )
    return null;
  return timingSafeEqual(
    Buffer.from(mac),
    Buffer.from(signature(`${verifier}.${expires}`)),
  )
    ? verifier
    : null;
}
