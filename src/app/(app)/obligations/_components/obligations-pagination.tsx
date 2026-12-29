import { Typography } from '@heroui/react';
import type { Route } from 'next';
import Link from 'next/link';

import { PendingPageLabel } from '@/components/pending-page-label';
import {
  OBLIGATIONS_PAGE_SIZE,
  type ObligationsListParams,
  obligationsHref,
} from '@/modules/obligations/list-filters';

export const ObligationsPagination = ({
  filters,
  total,
}: {
  filters: ObligationsListParams;
  total: number;
}) => {
  const last = Math.max(1, Math.ceil(total / OBLIGATIONS_PAGE_SIZE));
  if (last === 1) return null;
  return (
    <nav
      aria-label="Paginación de obligaciones"
      className="flex items-center justify-between gap-2 pt-4"
    >
      {filters.page > 1 ? (
        <Link
          prefetch={false}
          scroll={false}
          rel="prev"
          className="button button--outline button--sm min-h-11"
          href={
            obligationsHref({ ...filters, page: filters.page - 1 }) as Route
          }
        >
          <PendingPageLabel>Anterior</PendingPageLabel>
        </Link>
      ) : (
        <span />
      )}
      <Typography type="body-sm" color="muted">
        Página {filters.page} de {last}
      </Typography>
      {filters.page < last ? (
        <Link
          prefetch={false}
          scroll={false}
          rel="next"
          className="button button--outline button--sm min-h-11"
          href={
            obligationsHref({ ...filters, page: filters.page + 1 }) as Route
          }
        >
          <PendingPageLabel>Siguiente</PendingPageLabel>
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
};
