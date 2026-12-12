'use client';

import { Badge } from '@heroui/react';
import { IconBell } from '@tabler/icons-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/cn';
import type { UnreadNotificationSummary } from '@/modules/notifications/queries';

interface NotificationLinkProps {
  notificationSummary: UnreadNotificationSummary;
}

export const NotificationLink = ({
  notificationSummary,
}: NotificationLinkProps) => {
  const pathname = usePathname();

  const href = '/notifications';
  const active = pathname === href || pathname.startsWith(`${href}/`);

  const { count, maintenanceStatus } = notificationSummary;

  const hasUnread = count !== null && count > 0;
  const isUnconfirmed = maintenanceStatus === 'unconfirmed';
  const isCountUnavailable = count === null;

  const hasWarning = isUnconfirmed || isCountUnavailable;
  const showIndicator = hasUnread || hasWarning;

  const ariaLabel = [
    'Notificaciones',
    isCountUnavailable ? 'contador no disponible' : `${count} sin leer`,
    isUnconfirmed ? 'actualización no confirmada' : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Badge.Anchor className="shrink-0">
      <Link
        href={href}
        aria-current={
          pathname === href ? 'page' : active ? 'location' : undefined
        }
        aria-label={ariaLabel}
        className={cn(
          'flex size-11 items-center justify-center rounded-full border border-border motion-safe:transition-colors',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
          active
            ? 'bg-accent-soft text-accent-soft-foreground'
            : 'bg-surface text-foreground hover:bg-default',
        )}
      >
        <IconBell size={22} strokeWidth={1.75} aria-hidden="true" />
      </Link>

      {showIndicator && (
        <Badge
          aria-hidden="true"
          color={hasWarning ? 'warning' : 'accent'}
          variant={hasWarning ? 'soft' : 'primary'}
          placement="top-right"
          size="sm"
          className="pointer-events-none top-0.5! right-0.5! h-4.5 min-w-4.5 translate-none! transform-none! px-1"
        >
          <Badge.Label className="text-[10px] leading-none font-semibold tabular-nums">
            {hasUnread ? (count > 9 ? '9+' : count) : '!'}
          </Badge.Label>
        </Badge>
      )}
    </Badge.Anchor>
  );
};
