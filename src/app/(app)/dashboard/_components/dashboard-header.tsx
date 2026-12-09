import { Typography } from '@heroui/react';

import { formatDateLong } from '@/lib/dates';

import { CreateMenu } from './create-menu';

interface DashboardHeaderProps {
  today: string;
}

export const DashboardHeader = ({ today }: DashboardHeaderProps) => {
  return (
    <header className="flex min-w-0 flex-wrap items-center justify-between gap-3 py-1">
      <div className="min-w-0">
        <time
          dateTime={today}
          className="typography typography--body-xs text-muted mb-1 block font-medium"
        >
          Hoy · {formatDateLong(today)}
        </time>

        <Typography type="h1">
          Tu semana
          <span className="text-accent" aria-hidden="true">
            .
          </span>
        </Typography>
      </div>

      <CreateMenu />
    </header>
  );
};
