import { formatCOP } from '@/lib/money';

interface DistributionBarsProps {
  items: Array<{
    name: string;
    amount: string;
    share: number;
    color: string;
  }>;
}

export const DistributionBars = ({ items }: DistributionBarsProps) => {
  if (items.length === 0) {
    return (
      <p className="typography--body-sm text-center text-muted">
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
              <dt className="typography--body-sm min-w-0 font-medium wrap-break-word text-foreground">
                {item.name}
              </dt>

              <dd className="flex min-w-0 items-center justify-between gap-3 @min-[420px]:justify-end">
                <span className="typography--body-sm min-w-0 font-semibold wrap-anywhere text-foreground tabular-nums">
                  {formatCOP(item.amount)}
                </span>

                <span className="typography--body-xs w-14 shrink-0 text-right text-muted tabular-nums">
                  {item.share}%
                </span>
              </dd>
            </div>

            <div
              aria-hidden="true"
              className="h-2.5 w-full overflow-hidden rounded-full bg-background"
            >
              <div
                className="h-full rounded-full bg-accent"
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
};
