import type { Metadata } from 'next';

import { requireUser } from '@/modules/auth/session';
import { getNotifications } from '@/modules/notifications/queries';

import { NotificationsHeader } from './_components/notifications-header';
import { NotificationsList } from './_components/notifications-list';
import { NotificationsPagination } from './_components/notifications-pagination';

export const metadata: Metadata = {
  title: 'Notificaciones',
};

interface NotificationsPageProps {
  searchParams: Promise<{
    page?: string;
  }>;
}

export default async function NotificationsPage({
  searchParams,
}: NotificationsPageProps) {
  await requireUser();

  const { page: requestedPage } = await searchParams;
  const requested = Number(requestedPage);

  const page =
    Number.isSafeInteger(requested) && requested > 0 && requested <= 2147483647
      ? requested
      : 1;

  const { groups, unread, total } = await getNotifications(page);

  return (
    <div className="@container flex min-w-0 flex-col gap-6 pb-6">
      <NotificationsHeader unread={unread} />

      <NotificationsList groups={groups} />

      <NotificationsPagination page={page} total={total} />
    </div>
  );
}
