'use client';

import { useLinkStatus } from 'next/link';

import { cn } from '@/lib/cn';

export function NavigationPendingHint() {
  const { pending } = useLinkStatus();

  return (
    <span
      role={pending ? 'status' : undefined}
      className={cn(
        'pointer-events-none absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-current',
        pending ? 'opacity-100' : 'opacity-0',
      )}
    >
      {pending && <span className="sr-only">Abriendo pantalla…</span>}
    </span>
  );
}
