import type { ReactNode } from 'react';

import { BrandMark } from '@/components/layout/nav/brand-mark';
import { LegalLinks } from '@/components/legal-links';

interface PublicLayoutProps {
  children: ReactNode;
}

export default function PublicLayout({ children }: PublicLayoutProps) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-5 sm:px-8">
      <header className="flex items-center border-b border-border py-5">
        <BrandMark appearance="wordmark" />
      </header>

      <main className="min-w-0 flex-1 py-10 sm:py-14">{children}</main>

      <footer className="flex flex-col gap-3 border-t border-border py-6">
        <LegalLinks />

        <p className="typography--body-xs text-muted">
          © {new Date().getFullYear()} LuzVerde.
        </p>
      </footer>
    </div>
  );
}
