import { after, type NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { createSupabaseServerClient } from '@/lib/supabase/server';
import { clearLogoutNotice } from '@/modules/auth/logout-notice';
import { getOrigin } from '@/modules/auth/origin';
import {
  createRecoverySession,
  RECOVERY_COOKIE_NAME,
  RECOVERY_SESSION_TTL,
} from '@/modules/auth/recovery-session';
import { dispatchWelcomeEmail } from '@/modules/emails/welcome.service';

const callbackDestinationSchema = z.enum([
  '/dashboard',
  '/reset-password',
  '/settings/profile',
]);

const emailOtpTypeSchema = z.enum([
  'signup',
  'recovery',
  'email_change',
  'email',
]);

function redirectTo(path: string, origin: string) {
  const response = NextResponse.redirect(new URL(path, origin));

  response.headers.set('Cache-Control', 'no-store');
  response.headers.set('Referrer-Policy', 'no-referrer');

  return response;
}

function scheduleWelcomeEmail(userId: string) {
  after(async () => {
    try {
      await dispatchWelcomeEmail(userId);
    } catch (error) {
      console.error('No se pudo procesar el correo de bienvenida.', {
        name: error instanceof Error ? error.name : 'UnknownError',
      });
    }
  });
}

export async function GET(request: NextRequest) {
  const origin = getOrigin();
  const params = request.nextUrl.searchParams;

  const code = params.get('code');
  const tokenHash = params.get('token_hash');

  const destination = callbackDestinationSchema.safeParse(params.get('next'));
  const type = emailOtpTypeSchema.safeParse(params.get('type'));

  const next = destination.success ? destination.data : '/dashboard';
  const isRecovery = type.success && type.data === 'recovery';

  const callbackError = () =>
    redirectTo(
      isRecovery || next === '/reset-password'
        ? '/forgot-password?error=callback'
        : '/login?error=callback',
      origin,
    );

  if (params.has('error') || (code && tokenHash)) {
    return callbackError();
  }

  if (!code && !tokenHash) {
    return callbackError();
  }

  const supabase = await createSupabaseServerClient();

  if (code) {
    if (isRecovery || next === '/reset-password') {
      return callbackError();
    }

    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      console.error('[auth/callback]', {
        name: error.name,
        code: error.code,
        status: error.status,
      });

      return callbackError();
    }

    if (data.user?.email_confirmed_at) {
      scheduleWelcomeEmail(data.user.id);
    }

    if (data.session) await clearLogoutNotice();
    return redirectTo(next, origin);
  }

  if (!tokenHash || !type.success) {
    return callbackError();
  }

  if (next === '/reset-password' && !isRecovery) {
    return callbackError();
  }

  const { data, error } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: type.data,
  });

  if (error) {
    console.error('[auth/callback]', {
      name: error.name,
      code: error.code,
      status: error.status,
    });

    return callbackError();
  }

  if (data.session) await clearLogoutNotice();

  if (isRecovery) {
    if (!data.session) {
      return callbackError();
    }

    const { data: verified, error: claimsError } =
      await supabase.auth.getClaims(data.session.access_token);

    const sessionId = verified?.claims.session_id;

    if (claimsError || typeof sessionId !== 'string' || !sessionId) {
      return callbackError();
    }

    const response = redirectTo('/reset-password', origin);

    response.cookies.set(
      RECOVERY_COOKIE_NAME,
      createRecoverySession(sessionId),
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: RECOVERY_SESSION_TTL,
      },
    );

    return response;
  }

  if (data.user?.email_confirmed_at) {
    scheduleWelcomeEmail(data.user.id);
  }

  return redirectTo(next, origin);
}
