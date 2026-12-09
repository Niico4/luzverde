export function readResult<T>(result: { data: T; error: unknown }, operation: string): T {
  if (result.error) {
    throw new Error(`No se pudo ${operation}.`, { cause: result.error });
  }
  return result.data;
}
