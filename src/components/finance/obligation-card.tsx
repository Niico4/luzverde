import { ProgressBar } from '@heroui/react';
import { IconCalendar, IconRepeat } from '@tabler/icons-react';

import { formatDateCompact } from '@/lib/dates';

interface AccountProgressProps {
  value: number;
  label?: string;
}

export const AccountProgress = ({
  value,
  label = 'Progreso de pago',
}: AccountProgressProps) => {
  const progress = Number.isFinite(value)
    ? Math.min(100, Math.max(0, value))
    : 0;

  return (
    <div className="space-y-2">
      <div className="typography--body-xs flex flex-wrap items-center justify-between gap-2 text-muted">
        <span>{label}</span>

        <span className="font-medium tabular-nums">
          {Math.floor(progress)}%
        </span>
      </div>

      <ProgressBar
        aria-label={label}
        value={progress}
        size="sm"
        color={progress === 100 ? 'success' : 'accent'}
        className="w-full"
      >
        <ProgressBar.Track className="h-2 rounded-full bg-background">
          <ProgressBar.Fill className="rounded-full" />
        </ProgressBar.Track>
      </ProgressBar>
    </div>
  );
};

export const RecurringHint = ({ frequency }: { frequency: string | null }) => {
  const label =
    frequency === 'WEEKLY'
      ? 'Semanal'
      : frequency === 'SEMIMONTHLY'
        ? 'Quincenal'
        : frequency === 'MONTHLY'
          ? 'Mensual'
          : null;

  if (!label) return null;

  return (
    <span className="typography--body-xs inline-flex items-center gap-1.5 text-muted">
      <IconRepeat size={14} aria-hidden="true" />
      {label}
    </span>
  );
};

export const MiniDate = ({ date }: { date: string }) => {
  return (
    <span className="typography--body-xs inline-flex items-center gap-1.5 text-muted tabular-nums">
      <IconCalendar size={14} aria-hidden="true" />

      <time dateTime={date}>{formatDateCompact(date)}</time>
    </span>
  );
};
