import {
  IconArrowDownLeft,
  IconArrowUpRight,
  IconChevronRight,
} from '@tabler/icons-react';
import Link from 'next/link';

import { cn } from '@/lib/cn';
import { formatDateLong } from '@/lib/dates';
import { formatCOP } from '@/lib/money';
import type { AgendaEntry } from '@/modules/finance/agenda-contracts';

interface MovementListProps {
  entries: readonly AgendaEntry[];
  prefetch?: boolean;
}

export const MovementList = ({ entries, prefetch }: MovementListProps) => {
  return (
    <ul className="divide-border divide-y">
      {entries.map((entry) => {
        const isInflow = entry.type !== 'Pago';

        const DirectionIcon = isInflow ? IconArrowDownLeft : IconArrowUpRight;

        return (
          <li key={entry.id}>
            <Link
              href={entry.href}
              prefetch={prefetch}
              className="group hover:bg-accent/5 active:bg-accent/10 flex min-h-12 items-center gap-3 rounded-lg px-2 py-3 transition-colors"
            >
              <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <div className="min-w-0 flex-[1_1_9rem] space-y-1">
                  <p className="typography typography--body-sm font-semibold wrap-break-word text-neutral-700">
                    {entry.title}
                  </p>

                  <p className="typography typography--body-xs text-muted">
                    {entry.type} · {entry.description}
                    {entry.overdue && (
                      <span
                        className={cn(
                          'font-medium',
                          isInflow ? 'text-amber-800' : 'text-error',
                        )}
                      >
                        {' · Venció el '}
                        {formatDateLong(entry.date)}
                      </span>
                    )}
                  </p>
                </div>

                <span
                  className={cn(
                    'inline-flex min-w-0 items-center gap-1.5 text-sm font-semibold tabular-nums',
                    isInflow ? 'text-inflow' : 'text-outflow',
                  )}
                >
                  <DirectionIcon
                    size={15}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className="shrink-0"
                  />

                  <span className="min-w-0 wrap-anywhere">
                    {formatCOP(entry.amount)}
                  </span>
                </span>
              </div>

              <IconChevronRight
                size={15}
                aria-hidden="true"
                className="text-muted shrink-0 transition-transform motion-safe:group-hover:translate-x-0.5"
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
};
