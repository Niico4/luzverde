const DATA_ERROR_CODES = {
  INVALID_SESSION: 'PT401',
  INSUFFICIENT_PRIVILEGE: '42501',
  INVALID_JWT: 'PGRST301',
  INVALID_JWT_CLAIMS: 'PGRST303',
} as const;

const DATA_ERROR_MESSAGES = {
  SESSION_INVALID: 'SESSION_INVALID',
  AUTH_REQUIRED: 'AUTH_REQUIRED',
} as const;

export const DATA_AUTHORIZATION_MESSAGE =
  'No se pudo autorizar el acceso a los datos.';

type DataAuthorizationReason = 'session-invalid' | 'credential-rejected';

export class DataAuthorizationError extends Error {
  constructor(
    public readonly reason: DataAuthorizationReason,
    cause: unknown,
  ) {
    super(DATA_AUTHORIZATION_MESSAGE, { cause });

    this.name = 'DataAuthorizationError';
  }
}

export function throwIfDataAuthorizationError(
  error: unknown,
  status?: number,
): void {
  if (error instanceof DataAuthorizationError) {
    throw error;
  }

  if (error && typeof error === 'object' && 'code' in error) {
    const { code } = error;

    if (
      'message' in error &&
      ((code === DATA_ERROR_CODES.INVALID_SESSION &&
        error.message === DATA_ERROR_MESSAGES.SESSION_INVALID) ||
        (code === DATA_ERROR_CODES.INSUFFICIENT_PRIVILEGE &&
          error.message === DATA_ERROR_MESSAGES.AUTH_REQUIRED))
    ) {
      throw new DataAuthorizationError('session-invalid', error);
    }

    if (
      code === DATA_ERROR_CODES.INVALID_JWT ||
      code === DATA_ERROR_CODES.INVALID_JWT_CLAIMS
    ) {
      throw new DataAuthorizationError('credential-rejected', error);
    }
  }

  if (status === 401) {
    throw new DataAuthorizationError('credential-rejected', error);
  }
}
