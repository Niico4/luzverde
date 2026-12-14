import { IconArrowRight } from '@tabler/icons-react';
import Link from 'next/link';

export const LandingCTA = () => {
  return (
    <section
      aria-labelledby="cta-title"
      className="flex flex-col items-center gap-7 rounded-3xl bg-accent-soft px-6 py-12 text-center sm:px-12 sm:py-16"
    >
      <div className="flex max-w-xl flex-col items-center gap-4">
        <h2 id="cta-title" className="typography--h1 text-balance">
          Empieza a organizar <span className="text-accent">lo que viene.</span>
        </h2>

        <p className="typography--body max-w-md text-pretty text-muted">
          Tu próxima cuota, un cobro pendiente o el ingreso que esperas no
          deberían depender de tu memoria.
        </p>
      </div>

      <div className="flex flex-col items-center gap-3">
        <Link className="button button--primary button--lg" href="/register">
          Crear mi cuenta gratis
          <IconArrowRight aria-hidden="true" size={20} stroke={1.75} />
        </Link>

        <span className="typography--body-xs text-muted">
          Sin conectar tus cuentas bancarias.
        </span>
      </div>
    </section>
  );
};
