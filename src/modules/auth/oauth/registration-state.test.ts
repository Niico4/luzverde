import { afterEach, expect, it, vi } from 'vitest';

import {
  digest,
  issueRegistration,
  verifyRegistration,
} from './registration-state';

vi.mock('server-only', () => ({}));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});
it('binds the registration callback to the signed browser state and its expiry', () => {
  vi.stubEnv(
    'AUTH_RECOVERY_SECRET',
    'local-test-only-key-for-registration-state',
  );
  vi.useFakeTimers();
  const first = issueRegistration();
  const state = digest(`state:${first.verifier}`);
  expect(verifyRegistration(first.cookie, state)).toBe(first.verifier);
  expect(verifyRegistration(issueRegistration().cookie, state)).toBeNull();
  expect(verifyRegistration(first.cookie.replace(/^./, '!'), state)).toBeNull();
  expect(verifyRegistration(first.cookie, null)).toBeNull();
  vi.advanceTimersByTime(600001);
  expect(verifyRegistration(first.cookie, state)).toBeNull();
});
