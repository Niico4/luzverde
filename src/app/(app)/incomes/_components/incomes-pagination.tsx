import { Typography } from '@heroui/react';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import type { Route } from 'next';
import Link from 'next/link';

import { type IncomeFilters, incomeHref } from '@/modules/incomes/filters';

interface IncomePaginationProps {
  page: number;
  total: number;
  filters: IncomeFilters;
}

export const IncomePagination = ({
  page,
  total,
  filters,
}: IncomePaginationProps) => {
  const lastPage = Math.max(1, Math.ceil(total / 25));
  if (lastPage === 1) return null;

  return (
    <nav
      aria-label="Paginación de ingresos"
      className="flex items-center justify-between gap-2 pt-4"
    >
      {page > 1 ? (
        <Link
          href={
            incomeHref(
              filters.state,
              filters.type,
              undefined,
              page - 1,
            ) as Route
          }
          prefetch={false}
          scroll={false}
          rel="prev"
          className="button button--outline button--sm min-h-11"
        >
          <IconChevronLeft size={16} aria-hidden="true" /> Anterior
        </Link>
      ) : (
        <span />
      )}
      <Typography
        type="body-sm"
        color="muted"
        className="text-center tabular-nums"
      >
        Página {page} de {lastPage}
      </Typography>
      {page < lastPage ? (
        <Link
          href={
            incomeHref(
              filters.state,
              filters.type,
              undefined,
              page + 1,
            ) as Route
          }
          prefetch={false}
          scroll={false}
          rel="next"
          className="button button--outline button--sm min-h-11"
        >
          Siguiente <IconChevronRight size={16} aria-hidden="true" />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
};
