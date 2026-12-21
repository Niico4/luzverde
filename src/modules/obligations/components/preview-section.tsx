import { Typography } from '@heroui/react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

interface PreviewDetail {
  label: string;
  value: ReactNode;
}

interface ObligationPreviewSectionProps {
  id: string;
  heading: string;
  description: string;
  badge: string;
  badgeAccent?: boolean;
  title: string;
  titlePlaceholder: string;
  counterparty?: string | null;
  counterpartyLabel?: string;
  primaryLabel?: string;
  primaryValue?: ReactNode;
  secondaryLabel?: string;
  secondaryValue?: ReactNode;
  details?: PreviewDetail[];
  detailsTitle?: string;
  children?: ReactNode;
  footer?: ReactNode;
  loading?: boolean;
}

export const ObligationPreviewSection = ({
  id,
  heading,
  description,
  badge,
  badgeAccent = false,
  title,
  titlePlaceholder,
  counterparty,
  counterpartyLabel,
  primaryLabel,
  primaryValue,
  secondaryLabel,
  secondaryValue,
  details,
  detailsTitle,
  children,
  footer,
  loading = false,
}: ObligationPreviewSectionProps) => {
  const name = title.trim();
  const person = counterparty?.trim();

  const hasSummary = primaryLabel !== undefined && secondaryLabel !== undefined;

  return (
    <section
      aria-labelledby={id}
      aria-busy={loading}
      className="min-w-0 space-y-5 rounded-2xl border border-border bg-surface p-4 sm:p-5"
    >
      <div className="space-y-1">
        <Typography id={id} type="h4" weight="semibold">
          {heading}
        </Typography>

        <Typography type="body-sm" color="muted">
          {description}
        </Typography>
      </div>

      <div className="min-w-0 space-y-2">
        <span
          className={cn(
            'typography--body-xs inline-flex rounded-full px-2.5 py-1 font-medium',
            badgeAccent
              ? 'bg-accent-soft text-accent'
              : 'bg-surface-secondary text-foreground',
          )}
        >
          {badge}
        </span>

        <div className="min-w-0 space-y-1">
          <Typography type="h3" weight="semibold" className="wrap-break-word">
            {name || titlePlaceholder}
          </Typography>

          {person && (
            <Typography
              type="body-sm"
              color="muted"
              className="wrap-break-word"
            >
              {counterpartyLabel ? `${counterpartyLabel}: ` : ''}
              {person}
            </Typography>
          )}
        </div>
      </div>

      {hasSummary && (
        <div className="grid min-w-0 gap-4 border-t border-border pt-4 sm:grid-cols-2">
          <div className="min-w-0 space-y-1">
            <Typography type="body-sm" color="muted">
              {primaryLabel}
            </Typography>

            <Typography
              type="h2"
              weight="semibold"
              className="wrap-anywhere tabular-nums"
            >
              {primaryValue ?? '—'}
            </Typography>
          </div>

          <div className="min-w-0 space-y-1">
            <Typography type="body-sm" color="muted">
              {secondaryLabel}
            </Typography>

            <Typography type="body" weight="medium">
              {secondaryValue ?? 'Por definir'}
            </Typography>
          </div>
        </div>
      )}

      {children && (
        <div className="min-w-0 border-t border-border pt-4">{children}</div>
      )}

      {details && details.length > 0 && (
        <div className="space-y-3 rounded-xl bg-surface-secondary p-3.5">
          {detailsTitle && (
            <Typography type="body-sm" weight="medium">
              {detailsTitle}
            </Typography>
          )}

          <dl className="space-y-2.5">
            {details.map((detail) => (
              <div
                key={detail.label}
                className="flex flex-wrap items-center justify-between gap-2"
              >
                <dt className="typography--body-sm text-muted">
                  {detail.label}
                </dt>

                <dd className="typography--body-sm font-medium tabular-nums">
                  {detail.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {footer}
    </section>
  );
};
