import 'server-only';

import { headers } from 'next/headers';

import {
  measurePerformance,
  performanceEnabled,
  performanceIdHeader,
  requestKind,
} from './performance';

export async function getPerformanceContext() {
  if (!performanceEnabled()) return undefined;

  const requestHeaders = await headers();
  const requestId = requestHeaders.get(performanceIdHeader);
  if (
    !requestId ||
    !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(requestId)
  ) {
    return undefined;
  }
  return { requestId, kind: requestKind(requestHeaders) };
}

export function measureServerOperation<T>(
  operation: string,
  run: () => PromiseLike<T>,
): Promise<T> {
  if (!performanceEnabled()) return Promise.resolve(run());
  return getPerformanceContext().then((context) =>
    measurePerformance(context, operation, run),
  );
}
