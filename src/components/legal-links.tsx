import Link from 'next/link';

import { cn } from '@/lib/cn';

export const LegalLinks = ({ compact = false }: { compact?: boolean }) => {
  return (
    <nav
      aria-label="Información legal"
      className={cn(
        'flex flex-wrap items-center gap-x-5 gap-y-2 text-muted',
        compact ? 'typography--body-xs justify-center' : 'typography--body-sm',
      )}
    >
      <Link
        href="/privacy"
        className="transition-colors hover:text-foreground hover:underline focus-visible:underline"
      >
        Política de privacidad
      </Link>

      <Link
        href="/terms"
        className="transition-colors hover:text-foreground hover:underline focus-visible:underline"
      >
        Términos de uso
      </Link>
    </nav>
  );
};
