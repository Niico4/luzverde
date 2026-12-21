import {
  type AuthError,
  AuthInvalidJwtError,
  isAuthApiError,
  isAuthSessionMissingError,
  type User,
} from '@supabase/supabase-js';

type Identity =
  | { status: 'authenticated'; user: User }
  | { status: 'unauthenticated' }
  | { status: 'unavailable' };

const invalidCredentialCodes = new Set<NonNullable<AuthError['code']>>([
  'bad_jwt',
  'session_not_found',
  'session_expired',
  'refresh_token_not_found',
  'refresh_token_already_used',
  'user_not_found',
  'user_banned',
]);

export const AUTH_UNAVAILABLE_MESSAGE =
  'No pudimos verificar tu sesión. Inténtalo de nuevo en unos instantes.';

export class AuthUnavailableError extends Error {
  constructor() {
    super(AUTH_UNAVAILABLE_MESSAGE);
    this.name = 'AuthUnavailableError';
  }
}

export function isInvalidCredentialError(error: AuthError) {
  return (
    isAuthSessionMissingError(error) ||
    error instanceof AuthInvalidJwtError ||
    (isAuthApiError(error) &&
      error.status !== undefined &&
      error.status >= 400 &&
      error.status < 500 &&
      error.status !== 408 &&
      error.status !== 429 &&
      error.code !== undefined &&
      invalidCredentialCodes.has(error.code))
  );
}

export async function verifyIdentity(
  getUser: () => Promise<{
    data: { user: User | null };
    error: AuthError | null;
  }>,
): Promise<Identity> {
  try {
    const { data, error } = await getUser();
    if (!error) {
      if (!data.user) return { status: 'unauthenticated' };
      if (typeof data.user.id === 'string' && data.user.id) {
        return { status: 'authenticated', user: data.user };
      }
      return { status: 'unavailable' };
    }

    if (isInvalidCredentialError(error)) {
      return { status: 'unauthenticated' };
    }
  } catch {
    // A thrown transport or SDK error does not establish that a session ended.
  }

  return { status: 'unavailable' };
}
