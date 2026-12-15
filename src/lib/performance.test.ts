import { expect, it, vi } from 'vitest';

import { measurePerformance, requestKind } from './performance';

vi.mock('server-only', () => ({}));

it('distinguishes action, prefetch and navigation headers', () => {
  expect(requestKind(new Headers({ rsc: '1' }))).toBe('rsc');
  expect(
    requestKind(
      new Headers({ rsc: '1', 'next-router-segment-prefetch': '/_' }),
    ),
  ).toBe('prefetch');
  expect(requestKind(new Headers({ 'next-action': 'opaque' }))).toBe('action');
  expect(requestKind(new Headers())).toBe('other');
});

it('logs no return value or error detail and preserves operation semantics', async () => {
  const log = vi.spyOn(console, 'info').mockImplementation(() => {});
  const context = { requestId: crypto.randomUUID(), kind: 'rsc' as const };
  const failure = new Error('private error detail');
  try {
    await expect(
      measurePerformance(undefined, 'test.disabled', async () => 'private'),
    ).resolves.toBe('private');
    expect(log).not.toHaveBeenCalled();

    await expect(
      measurePerformance(context, 'test.query', async () => 'private'),
    ).resolves.toBe('private');
    await expect(
      measurePerformance(context, 'test.query', async () => {
        throw failure;
      }),
    ).rejects.toBe(failure);

    const rows = log.mock.calls.map(([line]) => JSON.parse(line));
    expect(rows).toEqual(
      ['returned', 'threw'].map((outcome) => ({
        event: 'luzverde.performance',
        ...context,
        operation: 'test.query',
        startedAt: expect.any(Number),
        durationMs: expect.any(Number),
        outcome,
      })),
    );
  } finally {
    log.mockRestore();
  }
});
