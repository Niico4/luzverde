import { Typography } from '@heroui/react';

import { MarkAllReadButton } from '@/modules/notifications/notification-actions';

interface NotificationsHeaderProps {
  unread: number;
}

export const NotificationsHeader = ({ unread }: NotificationsHeaderProps) => {
  return (
    <header className="flex min-w-0 flex-col gap-4">
      <div className="space-y-1">
        <Typography type="h1">Notificaciones</Typography>

        <Typography type="body-sm" color="muted">
          Mantente al tanto de tus próximos pagos y cobros.
        </Typography>
      </div>

      <div className="flex min-h-9 flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2" role="status">
          {unread > 0 && (
            <span
              className="size-2 shrink-0 rounded-full bg-accent"
              aria-hidden="true"
            />
          )}

          <Typography type="body-sm" color="muted" className="tabular-nums">
            {unread === 0
              ? 'Estás al día con tus notificaciones.'
              : `${unread} sin leer`}
          </Typography>
        </div>

        {unread > 0 && <MarkAllReadButton />}
      </div>
    </header>
  );
};
