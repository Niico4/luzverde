import { beforeEach, describe, expect, it, vi } from 'vitest';

import { refreshCurrentRoute } from '@/lib/revalidation';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
  updateNotificationPreferencesAction,
} from './actions';

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(),
}));
vi.mock('@/lib/revalidation', () => ({ refreshCurrentRoute: vi.fn() }));

const rpc = vi.fn();
const id = '123e4567-e89b-42d3-a456-426614174000';

beforeEach(() => {
  vi.clearAllMocks();
  rpc.mockReset();
  vi.mocked(createSupabaseServerClient).mockResolvedValue({
    rpc,
  } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
});

describe('notification mutations', () => {
  it('refreshes the current route after updating email preferences', async () => {
    rpc.mockResolvedValue({ error: null });

    await expect(
      updateNotificationPreferencesAction({ emailEnabled: false }),
    ).resolves.toMatchObject({ status: 'success' });
    expect(rpc).toHaveBeenCalledExactlyOnceWith(
      'update_notification_preferences',
      { p_email_enabled: false },
    );
    expect(refreshCurrentRoute).toHaveBeenCalledOnce();
  });

  it('does not refresh when updating email preferences fails', async () => {
    rpc.mockResolvedValue({ error: { message: 'unavailable' } });

    await expect(
      updateNotificationPreferencesAction({ emailEnabled: false }),
    ).resolves.toMatchObject({ status: 'error' });
    expect(refreshCurrentRoute).not.toHaveBeenCalled();
  });

  it('refreshes after marking one notification read', async () => {
    rpc.mockResolvedValue({ error: null });

    await expect(markNotificationReadAction(id)).resolves.toMatchObject({
      status: 'success',
    });
    expect(rpc).toHaveBeenCalledExactlyOnceWith('mark_notification_read', {
      p_notification_id: id,
    });
    expect(refreshCurrentRoute).toHaveBeenCalledOnce();
  });

  it('refreshes after marking all notifications read', async () => {
    rpc.mockResolvedValue({ error: null });

    await expect(markAllNotificationsReadAction()).resolves.toMatchObject({
      status: 'success',
    });
    expect(rpc).toHaveBeenCalledExactlyOnceWith('mark_all_notifications_read');
    expect(refreshCurrentRoute).toHaveBeenCalledOnce();
  });
});
