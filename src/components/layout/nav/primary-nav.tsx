'use client';

import {
  IconCoin,
  IconCreditCard,
  IconLayoutDashboard,
} from '@tabler/icons-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/cn';

const navigationItems = [
  {
    href: '/dashboard',
    label: 'Inicio',
    Icon: IconLayoutDashboard,
    routes: ['/dashboard'],
  },
  {
    href: '/obligations',
    label: 'Obligaciones',
    Icon: IconCreditCard,
    routes: ['/obligations', '/credits', '/accounts'],
  },
  {
    href: '/incomes',
    label: 'Ingresos',
    Icon: IconCoin,
    routes: ['/incomes'],
  },
] as const;

export const PrimaryNav = () => {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navegación principal"
      className="border-border bg-surface fixed inset-x-0 bottom-0 z-30 mx-auto max-w-(--app-mobile-width) border-t pt-2 pr-[max(0.75rem,var(--safe-right))] pb-[calc(var(--safe-bottom)+0.5rem)] pl-[max(0.75rem,var(--safe-left))] lg:static lg:z-auto lg:mx-0 lg:max-w-none lg:border-0 lg:bg-transparent lg:p-0"
    >
      <ul className="grid grid-cols-3 gap-2 lg:flex lg:items-center">
        {navigationItems.map(({ href, label, Icon, routes }) => {
          const active = routes.some(
            (route) => pathname === route || pathname.startsWith(`${route}/`),
          );

          return (
            <li key={href} className="min-w-0">
              <Link
                href={href}
                aria-current={
                  pathname === href ? 'page' : active ? 'location' : undefined
                }
                className={cn(
                  'focus-visible:outline-accent flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-xs leading-tight font-medium motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 lg:min-h-11 lg:flex-row lg:gap-2 lg:rounded-full lg:px-4 lg:text-sm',
                  active
                    ? 'bg-accent/10 text-brand-dark font-semibold lg:bg-surface'
                    : 'text-muted hover:bg-accent/5 hover:text-foreground',
                )}
              >
                <Icon
                  size={21}
                  strokeWidth={active ? 2 : 1.75}
                  className={cn('shrink-0', active && 'text-accent')}
                  aria-hidden="true"
                />

                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};
