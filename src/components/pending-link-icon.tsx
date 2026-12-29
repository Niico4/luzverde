'use client';

import { IconLoader2 } from '@tabler/icons-react';
import { useLinkStatus } from 'next/link';
import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

export const PendingLinkIcon = ({
  children,
  className,
  pendingLabel,
  spinnerSize = 18,
}: {
  children: ReactNode;
  className?: string;
  pendingLabel?: string;
  spinnerSize?: number;
}) => {
  const { pending } = useLinkStatus();

  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center',
        className,
      )}
    >
      <span
        className={cn('inline-flex', pending && 'opacity-0')}
        aria-hidden="true"
      >
        {children}
      </span>
      {pending && (
        <>
          <IconLoader2
            size={spinnerSize}
            strokeWidth={1.75}
            className="absolute text-current motion-safe:animate-spin"
            aria-hidden="true"
          />
          <span className="sr-only" role="status">
            Abriendo pantalla…
          </span>
          {pendingLabel && (
            <span
              aria-hidden="true"
              className="typography--body-xs absolute bottom-full left-1/2 mb-3 -translate-x-1/2 rounded-lg border border-border bg-surface px-2 py-1 font-medium whitespace-nowrap text-foreground shadow-sm lg:hidden"
            >
              {pendingLabel}
            </span>
          )}
        </>
      )}
    </span>
  );
};
