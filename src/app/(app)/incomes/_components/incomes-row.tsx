import { Chip, Typography } from '@heroui/react';
import {
  IconArrowDownLeft,
  IconChevronRight,
  IconRepeat,
} from '@tabler/icons-react';

import { PendingLinkIcon } from '@/components/pending-link-icon';
import { formatDateLong } from '@/lib/dates';
import { formatCOPDecimal } from '@/lib/money';
import type { IncomeItem } from '@/modules/finance/types';
import {
  getIncomeFrequencyLabel,
  getIncomeStatus,
} from '@/modules/incomes/presentation';

interface IncomeRowProps {
  income: IncomeItem;
  today?: string;
}

export const IncomeRow = ({ income, today }: IncomeRowProps) => {
  const status = getIncomeStatus({
    received: income.state === 'received',
    scheduledDate: income.scheduledDate,
    today,
  });

  const StatusIcon = status.icon;
  const frequency = getIncomeFrequencyLabel(income.frequency);

  return (
    <div className="flex min-w-0 items-center gap-3 px-3 py-4 hover:bg-surface-secondary motion-safe:transition-colors sm:px-5">
      {/* Tipo de movimiento */}
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-secondary text-muted">
        <PendingLinkIcon className="size-5.5">
          <IconArrowDownLeft size={22} strokeWidth={1.75} />
        </PendingLinkIcon>
      </div>

      {/* Información */}
      <div className="min-w-0 flex-1 space-y-1">
        <Typography type="body" weight="semibold" className="wrap-break-word">
          {income.title}
        </Typography>

        {(income.categoryName || income.isRecurring) && (
          <div className="typography--body-xs flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-muted">
            {income.categoryName && (
              <span className="wrap-break-word">{income.categoryName}</span>
            )}

            {income.categoryName && income.isRecurring && (
              <span aria-hidden="true">·</span>
            )}

            {income.isRecurring && (
              <span className="inline-flex items-center gap-1">
                <IconRepeat
                  size={14}
                  strokeWidth={1.75}
                  className="shrink-0"
                  aria-hidden="true"
                />

                {frequency ?? 'Recurrente'}
              </span>
            )}
          </div>
        )}

        <Typography type="body-xs" color="muted" className="tabular-nums">
          <time dateTime={income.scheduledDate}>
            {formatDateLong(income.scheduledDate)}
          </time>
        </Typography>
      </div>

      {/* Importe y estado */}
      <div className="max-w-[45%] min-w-0 shrink-0 space-y-1.5 text-right">
        <Typography
          type="body"
          weight="semibold"
          className="wrap-anywhere tabular-nums"
        >
          {formatCOPDecimal(income.amount)}
        </Typography>

        <div className="flex justify-end">
          <Chip
            color={status.color}
            variant="soft"
            size="sm"
            className={status.className}
          >
            <StatusIcon size={14} strokeWidth={1.75} aria-hidden="true" />

            {status.label}
          </Chip>
        </div>
      </div>

      <IconChevronRight
        size={17}
        strokeWidth={1.75}
        className="hidden shrink-0 text-muted sm:block"
        aria-hidden="true"
      />
    </div>
  );
};
