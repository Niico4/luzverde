import { Typography } from '@heroui/react';
import {
  IconAlertCircle,
  IconCalendar,
  IconCheck,
  IconChevronRight,
  IconClock,
  IconInfoCircle,
} from '@tabler/icons-react';
import Link from 'next/link';

import { NavigationPendingHint } from '@/components/navigation-pending-hint';
import { cn } from '@/lib/cn';
import { formatCOP } from '@/lib/money';
import { MarkReadButton } from '@/modules/notifications/notification-actions';
import type {
  NotificationType,
  NotificationWithAmount,
} from '@/modules/notifications/schema';

const notificationMeta = {
  DUE_SOON: {
    icon: IconCalendar,
    className: 'bg-amber-50 text-amber-600',
  },
  DUE_TODAY: {
    icon: IconClock,
    className: 'bg-amber-50 text-amber-600',
  },
  OVERDUE_2_DAYS: {
    icon: IconAlertCircle,
    className: 'bg-red-50 text-red-600',
  },
  OVERDUE_7_DAYS: {
    icon: IconAlertCircle,
    className: 'bg-red-50 text-red-600',
  },
  PAYMENT_CONFIRMATION: {
    icon: IconCheck,
    className: 'bg-green-50 text-green-700',
  },
  SYSTEM: {
    icon: IconInfoCircle,
    className: 'bg-surface-secondary text-muted',
  },
} satisfies Record<
  NotificationType,
  {
    icon: typeof IconCalendar;
    className: string;
  }
>;

const timeFormatter = new Intl.DateTimeFormat('es-CO', {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'America/Bogota',
});

type ObligationHref = `/credits/${string}` | `/accounts/${string}`;

interface NotificationItemProps {
  notification: NotificationWithAmount;
}

export const NotificationItem = ({ notification }: NotificationItemProps) => {
  const meta = notificationMeta[notification.notification_type];

  const Icon = meta.icon;

  const details =
    notification.details &&
    typeof notification.details === 'object' &&
    !Array.isArray(notification.details)
      ? notification.details
      : null;

  const creditId =
    typeof details?.credit_id === 'string' ? details.credit_id : null;

  const commitmentTitle =
    typeof details?.credit_title === 'string'
      ? details.credit_title
      : typeof details?.account_title === 'string'
        ? details.account_title
        : null;

  const installmentNumber = details?.installment_number;
  const installmentCount = details?.installment_count;

  const installmentLabel =
    typeof installmentNumber === 'number' &&
    typeof installmentCount === 'number'
      ? `Cuota ${installmentNumber} de ${installmentCount}`
      : null;

  const href: ObligationHref | null = notification.simple_account_id
    ? `/accounts/${notification.simple_account_id}`
    : notification.installment_id && creditId
      ? `/credits/${encodeURIComponent(creditId)}`
      : null;

  return (
    <article className="flex min-w-0 items-start gap-3 px-2 py-3">
      <span
        className={cn(
          'flex size-10 shrink-0 items-center justify-center rounded-xl',
          meta.className,
        )}
      >
        <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
      </span>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex min-w-0 items-start justify-between gap-3">
            <Typography type="body" className="font-medium wrap-break-word">
              {notification.title}
            </Typography>

            {!notification.is_read && (
              <span className="mt-2 size-2 shrink-0 rounded-full bg-accent">
                <span className="sr-only">Sin leer</span>
              </span>
            )}
          </div>

          <Typography type="body-sm" color="muted" className="wrap-break-word">
            {commitmentTitle || notification.message}
          </Typography>

          {installmentLabel && (
            <Typography type="body-xs" color="muted" className="tabular-nums">
              {installmentLabel}
            </Typography>
          )}

          {notification.amount_decimal !== null && (
            <Typography type="body" className="font-semibold tabular-nums">
              {formatCOP(notification.amount_decimal)}
            </Typography>
          )}

          <Typography type="body-xs" color="muted" className="tabular-nums">
            <time dateTime={notification.created_at}>
              {timeFormatter.format(new Date(notification.created_at))}
            </time>
          </Typography>
        </div>

        {(href || !notification.is_read) && (
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            {href && (
              <Link
                href={href}
                prefetch={false}
                className="typography--body-sm relative inline-flex min-h-9 items-center gap-1 font-medium text-accent hover:underline"
              >
                <NavigationPendingHint />
                Ver obligación
                <IconChevronRight
                  size={16}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </Link>
            )}

            {!notification.is_read && <MarkReadButton id={notification.id} />}
          </div>
        )}
      </div>
    </article>
  );
};
