import { Typography } from '@heroui/react';
import { IconCalendarCheck } from '@tabler/icons-react';

import { cn } from '@/lib/cn';

interface DashboardEmptyStateProps {
  title: string;
  description: string;
  className?: string;
}

export const DashboardEmptyState = ({
  title,
  description,
  className,
}: DashboardEmptyStateProps) => {
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col items-center justify-center gap-3 px-3 py-7 text-center',
        className,
      )}
    >
      <div className="bg-accent/10 text-accent flex size-14 items-center justify-center rounded-2xl">
        <IconCalendarCheck size={27} strokeWidth={1.6} aria-hidden="true" />
      </div>

      <div className="max-w-72 space-y-1">
        <Typography
          type="body-sm"
          weight="semibold"
          className="text-neutral-700"
        >
          {title}
        </Typography>

        <Typography type="body-sm" color="muted">
          {description}
        </Typography>
      </div>
    </div>
  );
};
