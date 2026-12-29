import { beforeEach, expect, it, vi } from 'vitest';

import { createSupabaseServerClient } from '@/lib/supabase/server';

import { getCreditDetail } from './credits/queries';
import {
  getAccountDetail,
  getAccountForEdit,
  getAccountTitle,
} from './simple-accounts/queries';

const { lookup, from, rpc } = vi.hoisted(() => ({
  lookup: vi.fn(),
  from: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from, rpc })),
}));
vi.mock('@/modules/categories/queries', () => ({
  loadCategories: async () => new Map(),
  getCategoryOptions: vi.fn(),
}));

const readers = [
  [
    'account detail',
    (id: string) =>
      getAccountDetail(id, { paymentsPage: 1, reschedulesPage: 1 }),
  ],
  ['account edit', getAccountForEdit],
  ['account metadata', getAccountTitle],
  ['credit detail, edit and metadata', getCreditDetail],
] as const;

beforeEach(() => {
  vi.clearAllMocks();
  from.mockReturnValue({
    select: () => ({
      eq: () => ({
        maybeSingle: lookup,
        order: async () => ({ data: [], error: null }),
      }),
    }),
  });
  rpc.mockReturnValue({
    single: async () => ({
      data: { principal_remaining: '0', contractual_remaining: '0' },
      error: null,
    }),
  });
});

it.each(readers)(
  '%s skips data access for a malformed identifier',
  async (_, read) => {
    lookup.mockResolvedValue({
      data: null,
      error: { code: '22P02' },
      status: 400,
    });
    expect(await read('not-a-uuid')).toBeNull();
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
    expect(from).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  },
);

const missingId = '00000000-0000-0000-0000-000000000001';

const usesSnapshot = (label: string) =>
  label === 'credit detail, edit and metadata' || label === 'account detail';

it.each(readers)(
  '%s checks a well-formed absent identifier with the Data API',
  async (label, read) => {
    lookup.mockResolvedValue({ data: null, error: null, status: 200 });
    if (usesSnapshot(label)) {
      rpc.mockResolvedValue({ data: null, error: null, status: 200 });
    }
    expect(await read(missingId)).toBeNull();
    if (usesSnapshot(label)) {
      expect(rpc).toHaveBeenCalledOnce();
    } else {
      expect(lookup).toHaveBeenCalledOnce();
    }
  },
);

it.each(readers)(
  '%s propagates authorization and availability failures',
  async (label, read) => {
    const setResult = (value: unknown) => {
      lookup.mockResolvedValue(value);
      if (usesSnapshot(label)) rpc.mockResolvedValue(value);
    };
    const denied = { code: 'PT401', message: 'SESSION_INVALID' };
    setResult({ data: null, error: denied, status: 401 });
    await expect(read(missingId)).rejects.toMatchObject({
      name: 'DataAuthorizationError',
      reason: 'session-invalid',
      cause: denied,
    });

    const consent = { code: 'PT403', message: 'LEGAL_ACCEPTANCE_REQUIRED' };
    setResult({ data: null, error: consent, status: 403 });
    await expect(read(missingId)).rejects.toMatchObject({
      name: 'DataAuthorizationError',
      reason: 'legal-acceptance-required',
      cause: consent,
    });

    const unavailable = { code: 'PGRST000', message: 'Database unavailable' };
    setResult({ data: null, error: unavailable, status: 503 });
    await expect(read(missingId)).rejects.toMatchObject({ cause: unavailable });

    const transport = new TypeError('fetch failed');
    lookup.mockRejectedValue(transport);
    if (usesSnapshot(label)) rpc.mockRejectedValue(transport);
    await expect(read(missingId)).rejects.toBe(transport);
  },
);
