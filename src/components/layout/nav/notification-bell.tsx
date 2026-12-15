import 'server-only';

import { IconBell } from '@tabler/icons-react';

import { getUnreadNotificationCount } from '@/modules/notifications/queries';

import { NotificationLink } from './notification-link';

export const NotificationBell = async () => {
  const notificationSummary = await getUnreadNotificationCount();

  return <NotificationLink notificationSummary={notificationSummary} />;
};

export const NotificationBellFallback = () => (
  <span
    aria-hidden="true"
    className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-foreground"
  >
    <IconBell size={22} strokeWidth={1.75} />
  </span>
);
