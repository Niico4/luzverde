import { IconArrowLeft } from '@tabler/icons-react';
import type { Route } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { PendingLinkIcon } from '@/components/pending-link-icon';
import { cn } from '@/lib/cn';

export const BackLink = ({
  href,
  children,
  className,
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) => {
  return (
    <Link
      href={href as Route}
      className={cn(
        'typography--body-sm inline-flex min-h-10 items-center gap-2 rounded-lg font-medium text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-safe:transition-colors',
        className,
      )}
    >
      <PendingLinkIcon className="size-4.5">
        <IconArrowLeft size={18} strokeWidth={1.75} />
      </PendingLinkIcon>
      {children}
    </Link>
  );
};
