'use client';

import {
  IconCalendarDollar,
  IconCashBanknoteDown,
  IconHome,
} from '@tabler/icons-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLayoutEffect, useRef, useState } from 'react';

import { PendingLinkIcon } from '@/components/pending-link-icon';
import { cn } from '@/lib/cn';

const navigationItems = [
  {
    href: '/dashboard',
    label: 'Inicio',
    Icon: IconHome,
    routes: ['/dashboard'],
  },
  {
    href: '/obligations',
    label: 'Obligaciones',
    Icon: IconCalendarDollar,
    routes: ['/obligations', '/credits', '/accounts'],
  },
  {
    href: '/incomes',
    label: 'Ingresos',
    Icon: IconCashBanknoteDown,
    routes: ['/incomes'],
  },
] as const;

const mobileColumns = [
  'grid-cols-[8.75rem_2.75rem_2.75rem]',
  'grid-cols-[2.75rem_8.75rem_2.75rem]',
  'grid-cols-[2.75rem_2.75rem_8.75rem]',
];

const mobileIndicatorPositions = [
  'translate-x-0',
  'translate-x-12',
  'translate-x-24',
];

export const PrimaryNav = () => {
  const pathname = usePathname();
  const listRef = useRef<HTMLUListElement>(null);

  const [indicator, setIndicator] = useState<{
    left: number;
    width: number;
  } | null>(null);

  const activeIndex = navigationItems.findIndex(({ routes }) =>
    routes.some(
      (route) => pathname === route || pathname.startsWith(`${route}/`),
    ),
  );

  useLayoutEffect(() => {
    const list = listRef.current;

    if (!list || activeIndex === -1) return;

    const item = list.children.item(activeIndex);

    if (!(item instanceof HTMLElement)) return;

    const updateIndicator = () => {
      if (getComputedStyle(list).display !== 'flex') return;

      const left = item.offsetLeft;
      const width = item.offsetWidth;

      setIndicator((previous) => {
        if (previous?.left === left && previous.width === width) {
          return previous;
        }

        return { left, width };
      });
    };

    updateIndicator();

    const observer = new ResizeObserver(updateIndicator);

    observer.observe(list);

    for (const child of list.children) {
      observer.observe(child);
    }

    return () => observer.disconnect();
  }, [activeIndex]);

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 mx-auto w-fit rounded-full border border-border bg-surface/40 p-1 shadow-sm backdrop-blur-xl lg:relative lg:inset-auto lg:z-auto lg:mx-0 lg:shadow-none"
    >
      <div className="relative">
        {/* Mobile indicator */}
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-y-0 left-0 w-35 rounded-full bg-accent-soft lg:hidden',
            'motion-safe:transition-[transform,opacity] motion-safe:duration-240 motion-safe:ease-[cubic-bezier(0.22,0.68,0,1)]',
            activeIndex === -1
              ? 'opacity-0'
              : cn('opacity-100', mobileIndicatorPositions[activeIndex]),
          )}
        />

        {/* Desktop indicator */}
        {indicator && (
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute inset-y-0 left-0 hidden rounded-full bg-accent-soft lg:block',
              'motion-safe:transition-[transform,width,opacity] motion-safe:duration-240 motion-safe:ease-[cubic-bezier(0.22,0.68,0,1)]',
              activeIndex === -1 ? 'opacity-0' : 'opacity-100',
            )}
            style={{
              width: indicator.width,
              transform: `translateX(${indicator.left}px)`,
            }}
          />
        )}

        <ul
          ref={listRef}
          className={cn(
            'relative z-10 grid gap-1',
            'motion-safe:transition-[grid-template-columns] motion-safe:duration-240 motion-safe:ease-[cubic-bezier(0.22,0.68,0,1)]',
            'lg:flex lg:items-center lg:transition-none',
            activeIndex === -1
              ? 'grid-cols-[4.75rem_4.75rem_4.75rem]'
              : mobileColumns[activeIndex],
          )}
        >
          {navigationItems.map(({ href, label, Icon }, index) => {
            const active = index === activeIndex;

            return (
              <li key={href} className="min-w-0">
                <Link
                  href={href}
                  aria-label={label}
                  aria-current={
                    pathname === href ? 'page' : active ? 'location' : undefined
                  }
                  className={cn(
                    'relative flex h-11 min-w-0 items-center justify-center rounded-full text-xs font-medium whitespace-nowrap',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                    'motion-safe:transition-colors motion-safe:duration-150',
                    'lg:gap-2 lg:overflow-visible lg:px-4 lg:text-sm',
                    active
                      ? cn(
                          'text-accent-soft-foreground',
                          !indicator && 'lg:bg-accent-soft',
                        )
                      : 'text-muted hover:bg-default hover:text-foreground',
                  )}
                >
                  <PendingLinkIcon
                    className="size-5.5 lg:size-5"
                    spinnerSize={20}
                    pendingLabel={!active ? label : undefined}
                  >
                    <Icon size={22} strokeWidth={1.75} className="lg:size-5" />
                  </PendingLinkIcon>

                  <span
                    className={cn(
                      'overflow-hidden whitespace-nowrap',
                      'motion-safe:transition-[max-width,margin-left,opacity] motion-safe:duration-240 motion-safe:ease-[cubic-bezier(0.22,0.68,0,1)]',
                      'lg:ml-0 lg:max-w-none lg:opacity-100 lg:transition-none',
                      active
                        ? 'ml-2 max-w-24 opacity-100'
                        : 'ml-0 max-w-0 opacity-0',
                    )}
                  >
                    {label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
};
