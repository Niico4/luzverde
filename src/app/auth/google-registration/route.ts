import { type NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { clearLogoutNotice } from '@/modules/auth/logout-notice';
import {
  registrationCookie,
  registrationPath,
  verifyRegistration,
} from '@/modules/auth/oauth/registration-state';
import { getOrigin } from '@/modules/auth/origin';
import { scheduleWelcomeEmail } from '@/modules/emails/welcome.service';
import { legalVersions } from '@/modules/legal/acceptance';

export async function GET(request: NextRequest) {
  const origin = getOrigin();
  function finish(path: string) {
    const response = NextResponse.redirect(new URL(path, origin));
    response.cookies.set(registrationCookie, '', {
      path: registrationPath,
      maxAge: 0,
    });
    response.headers.set('Cache-Control', 'no-store');
    response.headers.set('Referrer-Policy', 'no-referrer');
    return response;
  }
  const code = request.nextUrl.searchParams.get('code');
  const verifier = verifyRegistration(
    request.cookies.get(registrationCookie)?.value ?? '',
    request.nextUrl.searchParams.get('state'),
  );
  if (!code || !verifier) return finish('/login?error=callback');
  try {
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID ?? '',
        client_secret: process.env.GOOGLE_CLIENT_SECRET ?? '',
        grant_type: 'authorization_code',
        redirect_uri: origin + registrationPath,
        code,
        code_verifier: verifier,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    if (!tokenResponse.ok) return finish('/login?error=callback');
    const tokens = z
      .object({ access_token: z.string(), id_token: z.string() })
      .parse(await tokenResponse.json());
    // Bind admission to Google's authenticated subject, never to browser metadata.
    const profile = await fetch(
      'https://openidconnect.googleapis.com/v1/userinfo',
      {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
      },
    );
    if (!profile.ok) return finish('/login?error=callback');
    const { sub } = z
      .object({ sub: z.string().min(1), email_verified: z.literal(true) })
      .parse(await profile.json());
    const admission = await createSupabaseAdminClient().rpc(
      'prepare_google_registration',
      { p_subject: sub, p_version: legalVersions.privacy },
    );
    if (admission.error) return finish('/login?error=callback');
    const db = await createSupabaseServerClient();
    const { data, error } = await db.auth.signInWithIdToken({
      provider: 'google',
      token: tokens.id_token,
      access_token: tokens.access_token,
    });
    if (error || !data.session) return finish('/login?error=callback');
    await clearLogoutNotice();
    if (data.user?.email_confirmed_at) scheduleWelcomeEmail(data.user.id);
    return finish('/dashboard');
  } catch {
    return finish('/login?error=callback');
  }
}
