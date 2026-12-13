import {
  IconCalendar,
  IconChevronRight,
  IconRepeat,
} from '@tabler/icons-react';
import Link from 'next/link';

import { Progress } from '@/components/ui/card';
import { dueDescriptor, formatDateCompact } from '@/lib/dates';
import { formatCOP } from '@/lib/money';
import type { ObligationItem } from '@/modules/finance/types';

export function ObligationCard({
  obligation,
  today,
  compact,
}: {
  obligation: ObligationItem;
  today: string;
  compact?: boolean;
}) {
  const descriptor = dueDescriptor(obligation.dueDate, today);
  return (
    <Link
      href={obligation.href}
      className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line py-4 hover:bg-surface-subtle"
    >
      <div className="min-w-32 flex-1">
        <div className="flex items-center gap-2">
          <p className="text-[15px] font-semibold text-ink">
            {obligation.title}
          </p>
          {obligation.installmentNumber ? (
            <span className="shrink-0 text-[11px] font-medium text-ink-faint">
              {obligation.installmentNumber}/{obligation.installmentCount}
            </span>
          ) : null}
        </div>
        <p className="truncate text-[13px] text-ink-soft">
          {obligation.context}
          {obligation.categoryName ? ` · ${obligation.categoryName}` : ''}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium">
            {obligation.direction === 'INFLOW' ? 'Por cobrar' : 'Por pagar'}
          </span>
          {obligation.state === 'overdue' ? (
            <span className="text-[11px] font-medium text-error">
              {descriptor.label}
            </span>
          ) : (
            <span className="text-[11px] text-ink-faint">
              {descriptor.label}
            </span>
          )}
        </div>
      </div>
      <div className="shrink-0 text-right">
        <p
          className={`text-[15px] font-semibold ${
            obligation.direction === 'INFLOW' ? 'text-income' : 'text-ink'
          }`}
        >
          {obligation.direction === 'INFLOW' ? '+' : ''}
          {formatCOP(obligation.amount)}
        </p>
        {compact ? null : (
          <IconChevronRight size={18} className="ml-auto mt-2 text-ink-faint" />
        )}
      </div>
    </Link>
  );
}

export function DistributionBars({
  items,
}: {
  items: Array<{
    name: string;
    amount: string;
    share: number;
    color: string;
  }>;
}) {
  if (items.length === 0) {
    return (
      <p className="typography--body-sm text-muted text-center">
        Aún no hay obligaciones activas para distribuir por categoría.
      </p>
    );
  }

  return (
    <div className="@container min-w-0 space-y-4">
      <dl className="space-y-5">
        {items.slice(0, 5).map((item) => (
          <div key={item.name} className="min-w-0 space-y-2">
            <div className="grid min-w-0 items-center gap-x-4 gap-y-1 @min-[420px]:grid-cols-[minmax(0,1fr)_auto]">
              <dt className="typography--body-sm text-foreground min-w-0 font-medium wrap-break-word">
                {item.name}
              </dt>

              <dd className="flex min-w-0 items-center justify-between gap-3 @min-[420px]:justify-end">
                <span className="typography--body-sm text-foreground min-w-0 font-semibold wrap-anywhere tabular-nums">
                  {formatCOP(item.amount)}
                </span>

                <span className="typography--body-xs text-muted w-14 shrink-0 text-right tabular-nums">
                  {item.share}%
                </span>
              </dd>
            </div>

            <div
              aria-hidden="true"
              className="bg-background h-2.5 w-full overflow-hidden rounded-full"
            >
              <div
                className="bg-accent h-full rounded-full"
                style={{ width: `${item.share}%` }}
              />
            </div>
          </div>
        ))}
      </dl>

      {items.length > 5 && (
        <p className="typography--body-xs text-muted tabular-nums">
          Mostrando 5 de {items.length} categorías.
        </p>
      )}
    </div>
  );
}

export function AccountProgress({ value }: { value: number }) {
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-[12px] text-ink-soft">
        <span>Progreso de pago</span>
        <span>{Math.round(value)}%</span>
      </div>
      <Progress value={value} tone={value >= 100 ? 'mint' : 'brand'} />
    </div>
  );
}

export function RecurringHint({ frequency }: { frequency: string | null }) {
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
    <span className="inline-flex items-center gap-1 text-[11px] text-ink-faint">
      <IconRepeat size={13} /> {label}
    </span>
  );
}

export function MiniDate({ date }: { date: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-ink-faint">
      <IconCalendar size={13} /> {formatDateCompact(date)}
    </span>
  );
}
