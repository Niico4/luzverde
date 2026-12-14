import { Typography } from '@heroui/react';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import Link from 'next/link';

interface NotificationsPaginationProps {
  page: number;
  total: number;
}

const GROUPS_PER_PAGE = 10;

const linkClassName =
  'typography--body-sm border-border hover:bg-surface-secondary inline-flex min-h-9 items-center justify-center gap-1 rounded-full border px-3 font-medium transition-colors';

export const NotificationsPagination = ({
  page,
  total,
}: NotificationsPaginationProps) => {
  const hasPrevious = page > 1;
  const hasNext = page * GROUPS_PER_PAGE < total;

  if (!hasPrevious && !hasNext) return null;

  return (
    <nav
      aria-label="Paginación de notificaciones"
      className="grid grid-cols-3 items-center gap-2"
    >
      <div className="flex justify-start">
        {hasPrevious && (
          <Link
            href={
              page === 2 ? '/notifications' : `/notifications?page=${page - 1}`
            }
            className={linkClassName}
            rel="prev"
          >
            <IconChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
            Anterior
          </Link>
        )}
      </div>

      <Typography
        type="body-sm"
        color="muted"
        className="text-center tabular-nums"
      >
        Página {page}
      </Typography>

      <div className="flex justify-end">
        {hasNext && (
          <Link
            href={`/notifications?page=${page + 1}`}
            className={linkClassName}
            rel="next"
          >
            Siguiente
            <IconChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        )}
      </div>
    </nav>
  );
};
