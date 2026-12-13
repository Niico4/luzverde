import { Typography } from '@heroui/react';
import { IconCalendar } from '@tabler/icons-react';

import { formatDateLong } from '@/lib/dates';

interface DashboardHeaderProps {
  today: string;
}

export const DashboardHeader = ({ today }: DashboardHeaderProps) => {
  return (
    <header className="flex min-w-0 flex-col gap-3 pt-4 pb-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <Typography
          type="h1"
          className="text-xl font-semibold tracking-tight sm:text-2xl"
        >
          Tu semana
          <span className="text-accent" aria-hidden="true">
            .
          </span>
        </Typography>

        <p className="typography--body-sm text-muted">
          Esto es lo que viene en tus finanzas.
        </p>
      </div>

      <time
        dateTime={today}
        className="typography--body-xs inline-flex shrink-0 items-center gap-2 font-medium text-muted tabular-nums"
      >
        <IconCalendar size={17} strokeWidth={1.75} aria-hidden="true" />

        {formatDateLong(today)}
      </time>
    </header>
  );
};
