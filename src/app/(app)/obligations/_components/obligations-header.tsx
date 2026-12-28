import { Typography } from '@heroui/react';
import { IconPlus } from '@tabler/icons-react';
import Link from 'next/link';

import { NavigationPendingHint } from '@/components/navigation-pending-hint';

export const ObligationsHeader = () => {
  return (
    <header className="flex min-w-0 flex-col gap-4 @min-[640px]:flex-row @min-[640px]:items-center @min-[640px]:justify-between">
      <div className="min-w-0 space-y-1">
        <Typography type="h1">Obligaciones</Typography>

        <p className="typography--body-sm text-muted">
          Organiza tus pagos y cobros.
        </p>
      </div>

      <div className="grid w-full shrink-0 grid-cols-2 gap-2 @min-[640px]:flex @min-[640px]:w-auto">
        <Link
          href="/credits/new"
          className="button button--primary button--md relative min-h-11 w-full @min-[640px]:w-auto"
        >
          <NavigationPendingHint />
          <IconPlus size={18} strokeWidth={1.75} aria-hidden="true" />
          Crédito
        </Link>

        <Link
          href="/accounts/new"
          className="button button--outline button--md relative min-h-11 w-full @min-[640px]:w-auto"
        >
          <NavigationPendingHint />
          <IconPlus size={18} strokeWidth={1.75} aria-hidden="true" />
          Cuenta
        </Link>
      </div>
    </header>
  );
};
