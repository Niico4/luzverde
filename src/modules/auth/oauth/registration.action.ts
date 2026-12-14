'use server';
import type { Route } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { actionError } from '@/lib/action-state';
import { acceptanceSchema } from '@/modules/legal/acceptance';

import { getOrigin } from '../origin';
import { enabledProviders } from './providers';
import {
  digest,
  issueRegistration,
  registrationCookie,
  registrationPath,
} from './registration-state';

export async function startGoogleRegistration(input: unknown) {
  if (
    !acceptanceSchema.safeParse(input).success ||
    !enabledProviders().includes('google') ||
    !process.env.GOOGLE_CLIENT_ID ||
    !process.env.GOOGLE_CLIENT_SECRET
  )
    return actionError('No se pudo iniciar el registro con Google.');
  const origin = getOrigin();
  const { cookie, verifier } = issueRegistration();
  (await cookies()).set(registrationCookie, cookie, {
    httpOnly: true,
    sameSite: 'lax',
    secure: origin.startsWith('https:'),
    path: registrationPath,
    maxAge: 600,
  });
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: origin + registrationPath,
    response_type: 'code',
    scope: 'openid email profile',
    code_challenge_method: 'S256',
    code_challenge: digest(verifier),
    state: digest(`state:${verifier}`),
    prompt: 'select_account',
  }).toString();
  redirect(url.href as Route);
}
