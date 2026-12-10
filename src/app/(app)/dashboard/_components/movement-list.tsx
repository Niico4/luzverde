import {
  IconAlertCircle,
  IconArrowDownLeft,
  IconArrowUpRight,
  IconChevronRight,
} from '@tabler/icons-react';
import type { Route } from 'next';
import Link from 'next/link';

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
        const DirectionIcon =
          entry.type === 'Pago' ? IconArrowUpRight : IconArrowDownLeft;

        return (
          <li key={`${entry.type}-${entry.id}`}>
            <Link
              href={entry.href as Route}
              prefetch={prefetch}
              className="group hover:bg-default active:bg-default focus-visible:outline-focus flex min-h-12 items-center gap-3 rounded-lg px-2 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 motion-safe:transition-colors"
            >
              <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <div className="min-w-0 flex-[1_1_9rem] space-y-1">
                  <p className="typography--body-sm text-foreground font-semibold wrap-break-word">
                    {entry.title}
                  </p>

                  <p className="typography--body-xs text-muted">
                    {entry.type} · {entry.description}
                  </p>

                  {entry.overdue && (
                    <p className="typography--body-xs text-danger-soft-foreground flex items-center gap-1 font-medium">
                      <IconAlertCircle
                        size={13}
                        strokeWidth={1.75}
                        className="shrink-0"
                        aria-hidden="true"
                      />
                      Venció el {formatDateLong(entry.date)}
                    </p>
                  )}
                </div>

                <span className="text-foreground inline-flex max-w-full min-w-0 items-center gap-1.5 text-sm font-semibold tabular-nums">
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
                className="text-muted shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
};
