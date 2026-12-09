import { afterEach, describe, expect, it, vi } from 'vitest';

import { enabledProviders } from './providers';

describe('enabledProviders', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    { config: '', expected: [] },
    { config: 'unknown,github', expected: [] },
    { config: 'google', expected: ['google'] },
    { config: 'apple', expected: ['apple'] },
    { config: ' Apple,apple,unknown', expected: ['apple'] },
    { config: ' GOOGLE , APPLE ', expected: ['google', 'apple'] },
    { config: 'apple,google', expected: ['google', 'apple'] },
  ])('resolves supported providers from "$config"', ({ config, expected }) => {
    expect(enabledProviders(config)).toEqual(expected);
  });

  it('reads providers from the environment by default', () => {
    vi.stubEnv('OAUTH_PROVIDERS', 'google,apple');

    expect(enabledProviders()).toEqual(['google', 'apple']);
  });

  it('returns no providers when the environment variable is missing', () => {
    vi.stubEnv('OAUTH_PROVIDERS', undefined);

    expect(enabledProviders()).toEqual([]);
  });
});
