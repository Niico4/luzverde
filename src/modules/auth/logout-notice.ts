import 'server-only';

import { cookies } from 'next/headers';

export const LOGOUT_NOTICE_COOKIE = 'luzverde-logout-unconfirmed';

export async function setLogoutNotice() {
  (await cookies()).set(LOGOUT_NOTICE_COOKIE, '1', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 5 * 60,
  });
}

export async function clearLogoutNotice() {
  const store = await cookies();
  if (store.has(LOGOUT_NOTICE_COOKIE)) store.delete(LOGOUT_NOTICE_COOKIE);
}
