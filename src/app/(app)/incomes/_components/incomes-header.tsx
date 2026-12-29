import { Typography } from '@heroui/react';
import { IconPlus } from '@tabler/icons-react';
import Link from 'next/link';

import { PendingLinkIcon } from '@/components/pending-link-icon';

export const IncomeHeader = () => {
  return (
    <header className="flex min-w-0 flex-col gap-4 @min-[640px]:flex-row @min-[640px]:items-center @min-[640px]:justify-between">
      <div className="min-w-0 space-y-1">
        <Typography type="h1">Ingresos</Typography>

        <p className="typography--body-sm text-muted">
          Organiza el dinero que recibes y esperas recibir.
        </p>
      </div>

      <Link
        href="/incomes/new"
        className="button button--primary button--md relative min-h-11 w-full shrink-0 @min-[640px]:w-auto"
      >
        <PendingLinkIcon className="size-4.5">
          <IconPlus size={18} strokeWidth={1.75} />
        </PendingLinkIcon>
        Nuevo ingreso
      </Link>
    </header>
  );
};
