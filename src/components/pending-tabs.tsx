'use client';

import { IconLoader2 } from '@tabler/icons-react';
import { createContext, useContext } from 'react';

import { cn } from '@/lib/cn';

export const PendingTabContext = createContext<string | null>(null);

export const PendingTabLabel = ({
  id,
  children,
}: {
  id: string;
  children: string;
}) => {
  const pending = useContext(PendingTabContext) === id;

  return (
    <span className="relative inline-flex items-center justify-center">
      <span className={cn(pending && 'opacity-0')}>{children}</span>
      {pending && (
        <>
          <IconLoader2
            size={16}
            strokeWidth={1.75}
            className="absolute text-muted motion-safe:animate-spin"
            aria-hidden="true"
          />
          <span className="sr-only" role="status">
            Actualizando resultados…
          </span>
        </>
      )}
    </span>
  );
};
