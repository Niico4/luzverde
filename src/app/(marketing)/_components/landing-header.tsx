import Link from 'next/link';

import { BrandMark } from '@/components/layout/nav/brand-mark';

export const LandingHeader = () => {
  return (
    <header className="flex items-center justify-between gap-4 border-b border-border py-5 sm:py-6">
      <BrandMark appearance="wordmark" href="/" />

      <nav
        aria-label="Navegación principal"
        className="flex items-center gap-2 sm:gap-3"
      >
        <Link className="button button--ghost" href="/login">
          Iniciar sesión
        </Link>

        <Link
          className="button button--primary hidden sm:inline-flex"
          href="/register"
        >
          Comenzar gratis
        </Link>
      </nav>
    </header>
  );
};
