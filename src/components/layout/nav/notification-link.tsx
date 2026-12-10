'use client';

import { IconBell } from '@tabler/icons-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/cn';

interface NotificationLinkProps {
  unreadCount: number;
}

export const NotificationLink = ({ unreadCount }: NotificationLinkProps) => {
  const pathname = usePathname();

  const href = '/notifications';
  const active = pathname === href || pathname.startsWith(`${href}/`);

  const hasUnread = unreadCount > 0;

  return (
    <Link
      href={href}
      aria-current={
        pathname === href ? 'page' : active ? 'location' : undefined
      }
      aria-label={
        hasUnread ? `Notificaciones, ${unreadCount} sin leer` : 'Notificaciones'
      }
      className={cn(
        'relative flex size-11 shrink-0 items-center justify-center rounded-full motion-safe:transition-colors',
        'focus-visible:outline-accent focus-visible:outline-2 focus-visible:outline-offset-2',
        active
          ? 'bg-accent/10 text-brand-dark'
          : 'bg-surface text-muted hover:bg-accent/5 hover:text-brand-dark',
      )}
    >
      <IconBell size={22} strokeWidth={active ? 2 : 1.75} aria-hidden="true" />

      {hasUnread && (
        <span
          aria-hidden="true"
          className="bg-error absolute top-1 right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full px-1 text-[10px] leading-none font-semibold text-white tabular-nums"
        >
          {unreadCount > 9 ? '9+' : unreadCount}
        </span>
      )}
    </Link>
  );
};
