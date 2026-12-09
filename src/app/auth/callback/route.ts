import { type NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getOrigin } from '@/modules/auth/origin';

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

export async function GET(request: NextRequest) {
  const origin = getOrigin();
  const params = request.nextUrl.searchParams;

  const code = params.get('code');
  const tokenHash = params.get('token_hash');

  const destination = callbackDestinationSchema.safeParse(params.get('next'));

  const next = destination.success ? destination.data : '/dashboard';

  const callbackError = () => redirectTo('/login?error=callback', origin);

  if (params.has('error') || (code && tokenHash)) {
    return callbackError();
  }

  if (!code && !tokenHash) {
    return redirectTo('/login', origin);
  }

  const supabase = await createSupabaseServerClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      return callbackError();
    }

    return redirectTo(next, origin);
  }

  const type = emailOtpTypeSchema.safeParse(params.get('type'));

  if (!tokenHash || !type.success) {
    return callbackError();
  }

  const { error } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: type.data,
  });

  if (error) {
    return callbackError();
  }

  return redirectTo(
    type.data === 'recovery' ? '/reset-password' : next,
    origin,
  );
}
