import { beforeEach, describe, expect, it, vi } from 'vitest';

const { refresh, revalidatePath } = vi.hoisted(() => ({
  refresh: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({ refresh, revalidatePath }));

import { refreshCurrentRoute } from './revalidation';

describe('refreshCurrentRoute', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('refreshes the current dynamic route without invalidating prefetches', () => {
    refreshCurrentRoute();

    expect(refresh).toHaveBeenCalledOnce();
    expect(refresh).toHaveBeenCalledWith();
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
