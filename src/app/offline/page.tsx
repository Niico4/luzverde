import { IconCloudOff } from '@tabler/icons-react';
import Link from 'next/link';

import { BrandMark } from '@/components/layout/nav/brand-mark';

export const metadata = { title: 'Sin conexión' };

export default function OfflinePage() {
  return (
    <div className="flex min-h-dvh flex-col bg-surface px-6 py-8">
      <BrandMark />
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <span className="flex size-16 items-center justify-center rounded-3xl bg-surface-subtle text-ink-soft">
          <IconCloudOff size={30} />
        </span>
        <h1 className="mt-5 text-2xl font-bold tracking-[-0.02em]">
          Sin conexión
        </h1>
        <p className="mt-2 max-w-sm text-sm text-ink-soft">
          LuzVerde necesita conexión para mostrar y modificar tus datos
          financieros. Tus registros están seguros en el servidor.
        </p>
        <Link
          href="/dashboard"
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-2xl bg-brand px-5 text-[15px] font-medium text-white"
        >
          Reintentar
        </Link>
      </div>
    </div>
  );
}
