import type { NextRequest } from 'next/server';

import {
  measurePerformance,
  performanceEnabled,
  performanceIdHeader,
  requestKind,
} from '@/lib/performance';
import { updateSession } from '@/lib/supabase/middleware';

export async function proxy(request: NextRequest) {
  if (
    !performanceEnabled() ||
    !/^\/(?:(?:dashboard|obligations|accounts|credits|incomes|notifications|settings)(?:\/|$)|api\/agenda$)/.test(
      request.nextUrl.pathname,
    )
  ) {
    return updateSession(request);
  }

  const context = {
    requestId: crypto.randomUUID(),
    kind: requestKind(request.headers),
  };
  const response = await measurePerformance(context, 'proxy.total', () =>
    updateSession(request, context),
  );
  response.headers.set(performanceIdHeader, context.requestId);
  return response;
}

export const config = {
  matcher: [
    '/((?!api/cron/|_next/static|_next/image|favicon.ico|icons|brand|auth|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
