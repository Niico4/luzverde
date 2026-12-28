import {
  IconAlertCircle,
  IconArrowDownLeft,
  IconArrowUpRight,
  IconChevronRight,
} from '@tabler/icons-react';
import type { Route } from 'next';
import Link from 'next/link';

import { NavigationPendingHint } from '@/components/navigation-pending-hint';
import { formatDateLong } from '@/lib/dates';
import { formatCOP } from '@/lib/money';
import type { AgendaEntry } from '@/modules/finance/agenda-contracts';

interface MovementListProps {
  entries: readonly AgendaEntry[];
}

export const MovementList = ({ entries }: MovementListProps) => {
  return (
    <ul className="@container divide-y divide-border">
      {entries.map((entry) => {
        const DirectionIcon =
          entry.type === 'Pago' ? IconArrowUpRight : IconArrowDownLeft;

        return (
          <li key={`${entry.type}-${entry.id}`}>
            <Link
              href={entry.href as Route}
              prefetch={false}
              className="group relative flex min-h-16 items-center gap-3 rounded-xl px-2 py-3 hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-default motion-safe:transition-colors"
            >
              <NavigationPendingHint />
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-background text-muted">
                <DirectionIcon
                  size={22}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </span>

              <div className="grid min-w-0 flex-1 grid-cols-1 items-center gap-x-3 gap-y-1.5 @min-[480px]:grid-cols-[minmax(0,1fr)_auto]">
                <div className="min-w-0 space-y-1">
                  <p className="typography--body-sm font-medium wrap-break-word text-foreground">
                    {entry.title}
                  </p>

                  <p className="typography--body-xs wrap-break-word text-muted tabular-nums">
                    {entry.type} · {entry.description}
                  </p>

                  {entry.overdue && (
                    <p className="typography--body-xs flex items-start gap-1 font-medium text-red-600 tabular-nums">
                      <IconAlertCircle
                        size={13}
                        strokeWidth={1.75}
                        className="mt-0.5 shrink-0"
                        aria-hidden="true"
                      />

                      <span>Venció el {formatDateLong(entry.date)}</span>
                    </p>
                  )}
                </div>

                <span className="typography--body-sm max-w-full min-w-0 font-semibold wrap-anywhere text-foreground tabular-nums @min-[480px]:max-w-40 @min-[480px]:text-right">
                  {formatCOP(entry.amount)}
                </span>
              </div>

              <IconChevronRight
                size={16}
                strokeWidth={1.75}
                aria-hidden="true"
                className="shrink-0 text-muted motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
};
