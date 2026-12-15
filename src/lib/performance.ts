import 'server-only';

export const performanceIdHeader = 'x-luzverde-performance-id';

export const performanceEnabled = () =>
  process.env.LUZVERDE_PERFORMANCE_LOGS === '1';

type RequestKind = 'action' | 'prefetch' | 'rsc' | 'document' | 'other';

export function requestKind(headers: Headers): RequestKind {
  if (headers.has('next-action')) return 'action';
  if (
    headers.has('next-router-prefetch') ||
    headers.has('next-router-segment-prefetch') ||
    headers.get('purpose') === 'prefetch' ||
    headers.get('sec-purpose') === 'prefetch'
  ) {
    return 'prefetch';
  }
  if (headers.get('rsc') === '1') return 'rsc';
  if (headers.get('sec-fetch-dest') === 'document') return 'document';
  return 'other';
}

export type PerformanceContext = {
  requestId: string;
  kind: RequestKind;
};

export async function measurePerformance<T>(
  context: PerformanceContext | undefined,
  operation: string,
  run: () => PromiseLike<T>,
): Promise<T> {
  if (!context) return run();

  const started = performance.now();
  const startedAt = performance.timeOrigin + started;
  let outcome = 'returned';
  try {
    return await run();
  } catch (error) {
    outcome = 'threw';
    throw error;
  } finally {
    // biome-ignore lint/suspicious/noConsole: temporary structured runtime instrumentation
    console.info(
      JSON.stringify({
        event: 'luzverde.performance',
        ...context,
        operation,
        startedAt,
        durationMs: Math.round((performance.now() - started) * 10) / 10,
        outcome,
      }),
    );
  }
}
