import { afterEach, describe, expect, it, vi } from 'vitest';

import { enabledProviders } from './providers';

vi.mock('server-only', () => ({}));

describe('enabledProviders', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    { config: '', expected: [] },
    { config: 'unknown', expected: [] },
    { config: 'apple', expected: [] },
    { config: 'google', expected: ['google'] },
    { config: ' GOOGLE ', expected: ['google'] },
    { config: 'google,google', expected: ['google'] },
    { config: 'google,apple,unknown', expected: ['google'] },
  ])('resolves providers from "$config"', ({ config, expected }) => {
    expect(enabledProviders(config)).toEqual(expected);
  });

  it('reads providers from environment variables', () => {
    vi.stubEnv('OAUTH_PROVIDERS', 'google');

    expect(enabledProviders()).toEqual(['google']);
  });
});
