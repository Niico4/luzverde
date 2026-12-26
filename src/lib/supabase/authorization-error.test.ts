import { describe, expect, it } from 'vitest';

import {
  DataAuthorizationError,
  throwIfDataAuthorizationError,
} from './authorization-error';
import { readResult } from './read-result';

describe('Data API authorization errors', () => {
  it.each([
    { message: '' },
    {},
    null,
    { code: '42501', message: 'permission denied for table users' },
  ])(
    'rejects HTTP 401 even if the Data API omits a specific code (%j)',
    (cause) => {
      expect(() =>
        readResult({ data: [], error: cause, status: 401 }, 'leer datos'),
      ).toThrow(
        expect.objectContaining({ reason: 'credential-rejected', cause }),
      );
    },
  );

  it('preserves a regular HTTP 403 as a read error and supports callers without status', () => {
    const cause = {
      code: '42501',
      message: 'permission denied for table users',
    };
    expect(() =>
      readResult({ data: [], error: cause, status: 403 }, 'leer datos'),
    ).toThrow(expect.not.objectContaining({ name: 'DataAuthorizationError' }));
    expect(readResult({ data: null, error: null }, 'leer datos')).toBeNull();
  });
  it.each([
    ['PT401', 'SESSION_INVALID', 'session-invalid'],
    ['PT403', 'LEGAL_ACCEPTANCE_REQUIRED', 'legal-acceptance-required'],
    ['42501', 'AUTH_REQUIRED', 'session-invalid'],
    ['PGRST301', 'Invalid JWT', 'credential-rejected'],
    ['PGRST303', 'Invalid claims', 'credential-rejected'],
  ])(
    'preserves the original %s error through reads and subsequent catches',
    (code, message, reason) => {
      const original = { code, message };
      let caught: unknown;
      try {
        readResult({ data: [], error: original }, 'leer datos');
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(DataAuthorizationError);
      expect(caught).toMatchObject({ reason, cause: original });
      expect((caught as Error).cause).toBe(original);
      expect(() => throwIfDataAuthorizationError(caught)).toThrow(
        caught as Error,
      );
    },
  );

  it.each([
    { code: '42501', message: 'permission denied for table incomes' },
    { code: 'PT401', message: 'UNRELATED' },
    { code: 'PT403', message: 'UNRELATED' },
    { code: '42501', message: 'LEGAL_ACCEPTANCE_REQUIRED' },
    { code: '57014', message: 'statement timeout' },
    { code: 'XX000', message: 'internal error' },
    new TypeError('fetch failed'),
  ])('keeps ordinary read errors out of session recovery', (original) => {
    expect(() => throwIfDataAuthorizationError(original)).not.toThrow();
    expect(() =>
      readResult({ data: [], error: original }, 'leer datos'),
    ).toThrow('No se pudo leer datos.');
  });
});
