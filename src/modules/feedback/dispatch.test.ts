import { afterEach, expect, it, vi } from 'vitest';

import { dispatchFeedback } from './dispatch';

vi.mock('server-only', () => ({}));

const id = '71c75845-a568-4669-a421-990306aeb201';
const config = {
  apiKey: 'fixture',
  teamId: id,
  projectId: id,
  triageStateId: id,
  feedbackLabelId: id,
  bugLabelId: id,
  featureLabelId: id,
};
const report = {
  report_id: id,
  feedback_type: 'other',
  feedback_description: 'Synthetic feedback',
  area: 'dashboard',
  created_at: '2026-12-14T12:00:00Z',
  lease_token: id,
  allow_create: true,
};

afterEach(() => vi.unstubAllGlobals());

it('reconciles after a failed acknowledgement without sending a second mutation', async () => {
  const rpc = vi
    .fn()
    .mockResolvedValueOnce({ data: [report], error: null })
    .mockResolvedValueOnce({ error: { message: 'private' } })
    .mockResolvedValueOnce({
      data: [{ ...report, allow_create: false }],
      error: null,
    })
    .mockResolvedValueOnce({ data: true, error: null });
  const db = { rpc } as unknown as Parameters<typeof dispatchFeedback>[0];
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(
      Response.json({
        data: { issueCreate: { success: true, issue: { id } } },
      }),
    )
    .mockResolvedValueOnce(Response.json({ data: { issue: { id } } }));
  vi.stubGlobal('fetch', fetch);
  await expect(dispatchFeedback(db, config)).resolves.toMatchObject({
    synced: 0,
    failed: 1,
  });
  await expect(dispatchFeedback(db, config)).resolves.toMatchObject({
    synced: 1,
    failed: 0,
  });
  expect(String(fetch.mock.calls[1]?.[1]?.body)).not.toContain('mutation');
  expect(rpc).toHaveBeenLastCalledWith('finish_feedback_sync', {
    p_report_id: id,
    p_lease: id,
    p_issue_id: id,
  });
});

it('distinguishes a lost lease from a stored rate-limit result', async () => {
  const rpc = vi
    .fn()
    .mockResolvedValueOnce({ data: [report], error: null })
    .mockResolvedValueOnce({ data: false, error: null });
  const db = { rpc } as unknown as Parameters<typeof dispatchFeedback>[0];
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response(null, { status: 429 })),
  );
  await expect(dispatchFeedback(db, config)).resolves.toMatchObject({
    retry: 0,
    leaseLost: 1,
  });
  expect(rpc).toHaveBeenLastCalledWith('finish_feedback_sync', {
    p_report_id: id,
    p_lease: id,
    p_error: 'LINEAR_RATE_LIMITED',
  });
});
