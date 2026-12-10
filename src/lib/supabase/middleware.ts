import { createServerClient } from '@supabase/ssr';
import { type NextRequest, NextResponse } from 'next/server';

import { getPublicEnv } from '@/config/public-env';

import type { Database } from './database.types';

const PUBLIC_PATHS = new Set([
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/offline',
]);

const GUEST_ONLY_PATHS = new Set(['/login', '/register', '/forgot-password']);

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.has(pathname) || pathname.startsWith('/auth/');
}

function redirectWithSession(url: string, response: NextResponse) {
  const redirectResponse = NextResponse.redirect(url);

  for (const cookie of response.cookies.getAll()) {
    redirectResponse.cookies.set(cookie);
  }

  for (const header of ['Cache-Control', 'Expires', 'Pragma']) {
    const value = response.headers.get(header);

    if (value) {
      redirectResponse.headers.set(header, value);
    }
  }

  redirectResponse.headers.set('Cache-Control', 'private, no-store');

  return redirectResponse;
}

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const { supabaseUrl, supabasePublishableKey } = getPublicEnv();

  const supabase = createServerClient<Database>(
    supabaseUrl,
    supabasePublishableKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },

        setAll(cookiesToSet, headers: Record<string, string> = {}) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }

          response = NextResponse.next({ request });

          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }

          for (const [name, value] of Object.entries(headers)) {
            response.headers.set(name, value);
          }
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, search } = request.nextUrl;

  if (!user && !isPublicPath(pathname)) {
    const url = request.nextUrl.clone();

    url.pathname = '/login';
    url.search = '';
    url.searchParams.set('next', `${pathname}${search}`);

    return redirectWithSession(url.toString(), response);
  }

  if (user && GUEST_ONLY_PATHS.has(pathname)) {
    const url = request.nextUrl.clone();

    url.pathname = '/dashboard';
    url.search = '';

    return redirectWithSession(url.toString(), response);
  }

  return response;
}
