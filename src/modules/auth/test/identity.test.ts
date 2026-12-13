import {
  AuthApiError,
  type AuthError,
  AuthInvalidJwtError,
  AuthRetryableFetchError,
  AuthSessionMissingError,
  type User,
} from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';

import { verifyIdentity } from '../identity';

describe('verifyIdentity', () => {
  it('returns only the identity verified by getUser', async () => {
    const user: User = {
      id: 'user-id',
      aud: 'authenticated',
      created_at: '',
      app_metadata: {},
      user_metadata: {},
    };
    await expect(
      verifyIdentity(async () => ({ data: { user }, error: null })),
    ).resolves.toEqual({ status: 'authenticated', user });
  });

  it('recognizes absence with or without the SDK missing-session error', async () => {
    for (const error of [
      null,
      new AuthSessionMissingError(),
      new AuthInvalidJwtError('unused'),
    ]) {
      await expect(
        verifyIdentity(async () => ({ data: { user: null }, error })),
      ).resolves.toEqual({ status: 'unauthenticated' });
    }
  });

  it.each([
    [403, 'session_not_found'],
    [403, 'session_expired'],
    [401, 'bad_jwt'],
    [400, 'refresh_token_not_found'],
    [400, 'refresh_token_already_used'],
    [403, 'user_not_found'],
    [403, 'user_banned'],
  ] satisfies [number, NonNullable<AuthError['code']>][])(
    'rejects definite invalid credentials (%i / %s)',
    async (status, code) => {
      await expect(
        verifyIdentity(async () => ({
          data: { user: null },
          error: new AuthApiError('unused', status, code),
        })),
      ).resolves.toEqual({ status: 'unauthenticated' });
    },
  );

  it.each([
    new AuthRetryableFetchError('unused', 0),
    new AuthRetryableFetchError('unused', 503),
    new AuthApiError('unused', 429, 'over_request_rate_limit'),
    new AuthApiError('unused', 408, 'request_timeout'),
    new AuthApiError('unused', 503, 'session_not_found'),
    new AuthApiError('unused', 400, 'validation_failed'),
    new AuthApiError('unused', 401, 'no_authorization'),
    new AuthApiError('unused', 403, 'unexpected_failure'),
  ])('does not infer logout from %s', async (error) => {
    await expect(
      verifyIdentity(async () => ({ data: { user: null }, error })),
    ).resolves.toEqual({ status: 'unavailable' });
  });

  it('fails closed on unexpected exceptions', async () => {
    await expect(
      verifyIdentity(async () => {
        throw new Error('unexpected');
      }),
    ).resolves.toEqual({ status: 'unavailable' });
  });
});
