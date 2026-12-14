import { IconArrowUpRight } from '@tabler/icons-react';

import { BrandMark } from '@/components/layout/nav/brand-mark';
import { LegalLinks } from '@/components/legal-links';

export const LandingFooter = () => {
  return (
    <footer className="flex flex-col gap-8 border-t border-border py-8 sm:py-10">
      <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
        <div className="flex max-w-xs flex-col items-start gap-3">
          <BrandMark appearance="wordmark" href="/" />

          <p className="typography--body-sm text-muted">
            Una forma más clara de organizar tus compromisos financieros.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:items-end">
          <LegalLinks />

          <a
            className="typography--body-sm text-muted transition-colors hover:text-foreground hover:underline"
            href="mailto:nicogarzon131@gmail.com"
          >
            Contacto y soporte
          </a>
        </div>
      </div>

      <div className="typography--body-xs flex flex-wrap items-center justify-between gap-3 text-muted">
        <p>© {new Date().getFullYear()} LuzVerde.</p>

        <p className="flex items-center gap-1">
          Creado por
          <a
            className="inline-flex items-center gap-1 font-medium text-foreground transition-colors hover:text-accent"
            href="https://nicoo.dev"
            rel="noopener noreferrer"
            target="_blank"
          >
            Nicolás Garzón
            <IconArrowUpRight aria-hidden="true" size={14} stroke={1.75} />
          </a>
        </p>
      </div>
    </footer>
  );
};
