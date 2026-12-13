import { throwIfDataAuthorizationError } from './authorization-error';

export function readResult<T>(
  result: {
    data: T;
    error: unknown;
    status?: number;
  },
  operation: string,
): T {
  throwIfDataAuthorizationError(result.error, result.status);

  if (result.error) {
    throw new Error(`No se pudo ${operation}.`, {
      cause: result.error,
    });
  }

  return result.data;
}
