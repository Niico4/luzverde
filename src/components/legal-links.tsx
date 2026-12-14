import Link from 'next/link';

export const LegalLinks = () => {
  return (
    <nav
      aria-label="Información legal"
      className="typography--body-sm flex flex-wrap items-center gap-x-5 gap-y-2 text-muted"
    >
      <Link
        className="transition-colors hover:text-foreground hover:underline"
        href="/privacy"
      >
        Política de privacidad
      </Link>

      <Link
        className="transition-colors hover:text-foreground hover:underline"
        href="/terms"
      >
        Términos de uso
      </Link>
    </nav>
  );
};
