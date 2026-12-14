import Link from 'next/link';

import { BrandMark } from '@/components/layout/nav/brand-mark';

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col bg-surface px-6 py-8">
      <BrandMark />
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <p className="text-brand text-sm font-semibold">404</p>
        <h1 className="mt-2 text-2xl font-bold tracking-[-0.02em]">
          No encontramos esta página
        </h1>
        <p className="text-ink-soft mt-2 max-w-sm text-sm">
          Puede que el registro ya no exista o que el enlace esté incompleto.
        </p>
        <Link
          href="/dashboard"
          className="bg-brand mt-6 inline-flex min-h-11 items-center justify-center rounded-2xl px-5 text-[15px] font-medium text-white"
        >
          Volver al inicio
        </Link>
      </div>
    </div>
  );
}
