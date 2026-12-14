import { Card, Separator, Typography } from '@heroui/react';
import { IconBell } from '@tabler/icons-react';
import { Fragment } from 'react';

import { IllustratedEmptyState } from '@/components/illustrated-empty-state';
import { formatDateLong, todayInBogota } from '@/lib/dates';
import type {
  NotificationGroup,
  NotificationWithAmount,
} from '@/modules/notifications/schema';

import { NotificationItem } from './notification-item';

interface NotificationsListProps {
  groups: NotificationGroup[];
}

export const NotificationsList = ({ groups }: NotificationsListProps) => {
  if (groups.length === 0) {
    return (
      <IllustratedEmptyState
        icon={IconBell}
        title="Sin notificaciones"
        description="Aquí encontrarás los recordatorios de tus próximos pagos y cobros."
        className="py-10"
      />
    );
  }

  const today = todayInBogota();

  const previousDay = new Date(`${today}T00:00:00Z`);
  previousDay.setUTCDate(previousDay.getUTCDate() - 1);

  const yesterday = previousDay.toISOString().slice(0, 10);

  const groupsByDay = new Map<string, NotificationWithAmount[]>();

  for (const group of groups) {
    const items = groupsByDay.get(group.day) ?? [];

    items.push(...group.items);

    groupsByDay.set(group.day, items);
  }

  const days = [...groupsByDay.entries()].sort(([a], [b]) =>
    b.localeCompare(a),
  );

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {days.map(([day, items]) => {
        const relativeLabel =
          day === today ? 'Hoy' : day === yesterday ? 'Ayer' : null;

        const notifications = items.toSorted(
          (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
        );

        const headingId = `notifications-${day}`;

        return (
          <section
            key={day}
            aria-labelledby={headingId}
            className="flex min-w-0 flex-col gap-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Typography type="h4" id={headingId}>
                {relativeLabel ?? formatDateLong(day)}
              </Typography>

              {relativeLabel && (
                <Typography
                  type="body-xs"
                  color="muted"
                  className="tabular-nums"
                >
                  <time dateTime={day}>{formatDateLong(day)}</time>
                </Typography>
              )}
            </div>

            <Card className="min-w-0 p-2">
              <Card.Content className="gap-0 p-0">
                {notifications.map((notification, index) => (
                  <Fragment key={notification.id}>
                    {index > 0 && <Separator />}

                    <NotificationItem notification={notification} />
                  </Fragment>
                ))}
              </Card.Content>
            </Card>
          </section>
        );
      })}
    </div>
  );
};
