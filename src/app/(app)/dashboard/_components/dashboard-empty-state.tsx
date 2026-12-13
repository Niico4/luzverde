import { Typography } from '@heroui/react';
import {
  IconCalendarCheck,
  IconCalendarClock,
  IconChartBar,
} from '@tabler/icons-react';

import { cn } from '@/lib/cn';

const illustrations = {
  agenda: IconCalendarCheck,
  upcoming: IconCalendarClock,
  projection: IconChartBar,
} as const;

interface DashboardEmptyStateProps {
  title: string;
  description: string;
  variant?: keyof typeof illustrations;
  className?: string;
}

export const DashboardEmptyState = ({
  title,
  description,
  variant = 'agenda',
  className,
}: DashboardEmptyStateProps) => {
  const Icon = illustrations[variant];

  return (
    <div
      className={cn(
        'flex min-w-0 flex-col items-center justify-center gap-3 px-3 py-5 text-center',
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="relative flex h-24 w-28 shrink-0 items-center justify-center"
      >
        {/* Background */}
        <span className="absolute size-22 rounded-full bg-background" />

        {/* Decorative orbit */}
        <span className="absolute size-18 rounded-full border border-dashed border-accent/20" />

        {/* Back layers */}
        <span className="absolute size-14 -rotate-12 rounded-2xl bg-accent/15" />

        <span className="absolute size-14 translate-x-1 rotate-12 rounded-2xl border border-border bg-surface" />

        {/* Main illustration */}
        <span className="relative flex size-14 items-center justify-center rounded-2xl border border-border bg-surface text-accent">
          <Icon size={29} strokeWidth={1.65} />
        </span>

        {/* Decorative details */}
        <span className="bg-brand-luz-green absolute top-4 right-4 size-2 rounded-full" />

        <span className="absolute bottom-7 left-3 size-1.5 rounded-full bg-accent/30" />

        <span className="absolute top-4 left-4 text-lg leading-none text-accent/40">
          +
        </span>

        <span className="absolute right-4 bottom-3 text-sm leading-none text-accent/40">
          +
        </span>
      </div>

      <div className="max-w-72 space-y-1.5 text-center">
        <Typography
          type="body-sm"
          weight="semibold"
          className="text-center text-foreground"
        >
          {title}
        </Typography>

        <Typography
          type="body-xs"
          color="muted"
          className="text-center leading-relaxed text-balance"
        >
          {description}
        </Typography>
      </div>
    </div>
  );
};
