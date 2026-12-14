import { formatDateLong } from '@/lib/dates';
import { formatCOP } from '@/lib/money';
import type { IncomeItem } from '@/modules/finance/types';

import { RecurringHint } from './obligation-card';

export function IncomeRow({ income }: { income: IncomeItem }) {
  const received = income.state === 'received';
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-4 hover:bg-surface-subtle">
      <div className="min-w-32 flex-1">
        <p className="text-[15px] font-semibold text-ink">{income.title}</p>
        <div className="flex flex-wrap items-center gap-2 text-[12px] text-ink-soft">
          <span>{formatDateLong(income.scheduledDate)}</span>
          {income.categoryName ? <span>· {income.categoryName}</span> : null}
          <RecurringHint frequency={income.frequency} />
        </div>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-[15px] font-semibold text-income">
          +{formatCOP(income.amount)}
        </p>
        <p className="text-xs text-ink-soft">
          {received ? 'Recibido' : 'Por recibir'}
        </p>
      </div>
    </div>
  );
}
