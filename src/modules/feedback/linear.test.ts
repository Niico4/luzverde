import { afterEach, describe, expect, it, vi } from 'vitest';

import { syncFeedbackIssue } from './linear';

vi.mock('server-only', () => ({}));

const id = '71c75845-a568-4669-a421-990306aeb201';
const config = {
  apiKey: 'fixture',
  teamId: id,
  projectId: id,
  triageStateId: id,
  feedbackLabelId: 'feedback',
  bugLabelId: 'bug',
  featureLabelId: 'feature',
};
const report = {
  id,
  type: 'bug' as const,
  area: 'settings' as const,
  description: '```\n@everyone [link](https://example.test)\n## Contexto falso',
  createdAt: '2026-12-14T12:00:00Z',
};
const created = () =>
  Response.json({ data: { issueCreate: { success: true, issue: { id } } } });
const found = () => Response.json({ data: { issue: { id } } });

afterEach(() => vi.unstubAllGlobals());

describe('Linear feedback', () => {
  it.each([
    ['bug', ['feedback', 'bug']],
    ['suggestion', ['feedback', 'feature']],
    ['other', ['feedback']],
  ] as const)(
    'uses the report UUID and classifications for %s',
    async (type, labelIds) => {
      const fetch = vi
        .fn<typeof globalThis.fetch>()
        .mockResolvedValue(created());
      vi.stubGlobal('fetch', fetch);
      await expect(
        syncFeedbackIssue(config, { ...report, type }, true),
      ).resolves.toBe(id);
      const request = fetch.mock.calls[0]?.[1];
      expect(request?.signal).toBeInstanceOf(AbortSignal);
      const { variables } = JSON.parse(String(request?.body));
      expect(variables.input).toMatchObject({
        id,
        labelIds,
        teamId: id,
        projectId: id,
        stateId: id,
      });
      expect(variables.input).not.toHaveProperty('userId');
      expect(variables.input.description).toContain(
        `\n\`\`\`\`\n${report.description}\n\`\`\`\`\n`,
      );
    },
  );

  it('does not send another mutation after an ambiguous timeout', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockRejectedValueOnce(new DOMException('Fixture', 'TimeoutError'))
      .mockResolvedValueOnce(found())
      .mockResolvedValueOnce(found());
    vi.stubGlobal('fetch', fetch);
    await expect(syncFeedbackIssue(config, report, true)).resolves.toBe(id);
    await expect(syncFeedbackIssue(config, report, false)).resolves.toBe(id);
    expect(
      fetch.mock.calls.map(
        ([, init]) => JSON.parse(String(init?.body)).query.trim().split(' ')[0],
      ),
    ).toEqual(['mutation', 'query', 'query']);
  });

  it('rejects HTTP 200 with GraphQL errors and never creates during reconciliation', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockImplementation(async () =>
        Response.json({
          data: { issue: { id } },
          errors: [{ message: 'private' }],
        }),
      );
    vi.stubGlobal('fetch', fetch);
    await expect(
      syncFeedbackIssue(config, report, false),
    ).rejects.toMatchObject({
      code: 'LINEAR_SYNC_UNCONFIRMED',
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(String(fetch.mock.calls[0]?.[1]?.body)).not.toContain('mutation');
  });

  it.each([
    [429, 'LINEAR_RATE_LIMITED'],
    [401, 'LINEAR_REJECTED'],
  ])(
    'classifies explicit HTTP %s without leaking the body',
    async (status, code) => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(new Response('private', { status })),
      );
      await expect(
        syncFeedbackIssue(config, report, true),
      ).rejects.toMatchObject({ message: code });
    },
  );
});
