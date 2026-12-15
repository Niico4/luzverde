import { createServerClient } from '@supabase/ssr';
import { type NextRequest, NextResponse } from 'next/server';

import { getPublicEnv } from '@/config/public-env';
import {
  measurePerformance,
  type PerformanceContext,
  performanceIdHeader,
} from '@/lib/performance';
import {
  AUTH_UNAVAILABLE_MESSAGE,
  verifyIdentity,
} from '@/modules/auth/identity';

import type { Database } from './database.types';

const PUBLIC_PATHS = new Set([
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
]);

const GUEST_ONLY_PATHS = new Set(['/login', '/register', '/forgot-password']);

const SESSION_INDEPENDENT_PATHS = new Set([
  '/',
  '/privacy',
  '/terms',
  '/robots.txt',
  '/sitemap.xml',
]);

function isSessionIndependentPath(pathname: string): boolean {
  return (
    SESSION_INDEPENDENT_PATHS.has(pathname) ||
    /^\/(?:opengraph|twitter)-image(?:-[a-zA-Z0-9_-]+)?$/.test(pathname)
  );
}

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.has(pathname) || pathname.startsWith('/auth/');
}

function withSession(
  target: NextResponse,
  source: NextResponse,
  sdkHeaders: Headers,
) {
  sdkHeaders.forEach((value, name) => {
    target.headers.set(name, value);
  });

  for (const cookie of source.cookies.getAll()) {
    target.cookies.set(cookie);
  }

  target.headers.set('Cache-Control', 'private, no-store');

  return target;
}

function unavailableResponse(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.json(
      { error: AUTH_UNAVAILABLE_MESSAGE },
      { status: 503 },
    );
  }

  if (request.method !== 'GET') {
    return new NextResponse(AUTH_UNAVAILABLE_MESSAGE, {
      status: 503,
      headers: { 'Content-Type': 'text/plain' },
    });
  }

  return new NextResponse(
    `
    <!doctype html>
    <html lang="es">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Sesión no verificada · LuzVerde</title>
      </head>
      <body>
        <main>
          <h1>No pudimos verificar tu sesión</h1>
          <p>Inténtalo de nuevo en unos instantes.</p>
          <a href="">Reintentar</a>
        </main>
      </body>
    </html>
    `,
    {
      status: 503,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    },
  );
}

export async function updateSession(
  request: NextRequest,
  performanceContext?: PerformanceContext,
) {
  const { pathname, search } = request.nextUrl;

  // Public product information and metadata do not depend on sessions.
  if (isSessionIndependentPath(pathname)) {
    return NextResponse.next();
  }

  const continueRequest = () => {
    if (!performanceContext) return NextResponse.next({ request });

    // Clone after any cookie refresh and overwrite any client-supplied ID.
    const headers = new Headers(request.headers);
    headers.set(performanceIdHeader, performanceContext.requestId);
    return NextResponse.next({ request: { headers } });
  };
  let response = continueRequest();
  const sdkHeaders = new Headers();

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

          const previousCookies = response.cookies.getAll();
          response = continueRequest();

          for (const cookie of previousCookies) {
            response.cookies.set(cookie);
          }

          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }

          for (const [name, value] of Object.entries(headers)) {
            sdkHeaders.set(name, value);
          }

          sdkHeaders.forEach((value, name) => {
            response.headers.set(name, value);
          });
        },
      },
    },
  );

  const { status } = await measurePerformance(
    performanceContext,
    'proxy.identity',
    () => verifyIdentity(() => supabase.auth.getUser()),
  );

  if (status === 'unavailable' && !isPublicPath(pathname)) {
    return withSession(unavailableResponse(request), response, sdkHeaders);
  }

  if (status === 'unauthenticated' && !isPublicPath(pathname)) {
    if (pathname === '/api/agenda') {
      return withSession(
        NextResponse.json(
          {
            code: 'SESSION_INVALID',
            error: 'Sesión no válida.',
          },
          { status: 401 },
        ),
        response,
        sdkHeaders,
      );
    }

    const url = request.nextUrl.clone();

    url.pathname = '/login';
    url.search = '';
    url.searchParams.set('next', `${pathname}${search}`);

    return withSession(NextResponse.redirect(url), response, sdkHeaders);
  }

  if (status === 'authenticated' && GUEST_ONLY_PATHS.has(pathname)) {
    const url = request.nextUrl.clone();

    url.pathname = '/dashboard';
    url.search = '';

    return withSession(NextResponse.redirect(url), response, sdkHeaders);
  }

  if (
    status === 'authenticated' &&
    !isPublicPath(pathname) &&
    pathname !== '/accept'
  ) {
    const { data, error } = await measurePerformance(
      performanceContext,
      'proxy.legal',
      () => supabase.rpc('has_current_acceptance'),
    );

    if (error) {
      return withSession(unavailableResponse(request), response, sdkHeaders);
    }

    if (!data) {
      return withSession(
        pathname.startsWith('/api/')
          ? NextResponse.json(
              { code: 'LEGAL_ACCEPTANCE_REQUIRED' },
              { status: 403 },
            )
          : NextResponse.redirect(new URL('/accept', request.url), 303),
        response,
        sdkHeaders,
      );
    }
  }

  return response;
}
