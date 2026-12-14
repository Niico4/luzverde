import { IconArrowRight, IconCheck } from '@tabler/icons-react';
import Link from 'next/link';

export const LandingHero = () => {
  return (
    <section
      aria-labelledby="landing-title"
      className="flex flex-col items-center gap-8 pt-16 pb-12 text-center sm:pt-24 sm:pb-16 lg:pt-28"
    >
      <div className="flex max-w-3xl flex-col items-center gap-5">
        <span className="typography--body-sm font-medium text-accent">
          Tus compromisos financieros, en orden.
        </span>

        <h1
          id="landing-title"
          className="typography--display font-semibold text-balance"
        >
          Ten claro <span className="text-accent">lo que viene.</span>
        </h1>

        <p className="typography--body max-w-xl text-pretty text-muted">
          Organiza lo que tienes que pagar, cobrar y recibir en un solo lugar.
          Anticipa tus próximos compromisos financieros sin depender de tu
          memoria.
        </p>
      </div>

      <div className="flex flex-col items-center gap-5">
        <Link className="button button--primary button--lg" href="/register">
          Comenzar gratis
          <IconArrowRight aria-hidden="true" size={20} stroke={1.75} />
        </Link>

        <div className="typography--body-sm flex flex-wrap justify-center gap-x-5 gap-y-2 text-muted">
          <span className="flex items-center gap-1.5">
            <IconCheck
              aria-hidden="true"
              className="text-accent"
              size={16}
              stroke={1.75}
            />
            Acceso gratuito
          </span>

          <span className="flex items-center gap-1.5">
            <IconCheck
              aria-hidden="true"
              className="text-accent"
              size={16}
              stroke={1.75}
            />
            Sin conectar cuentas bancarias
          </span>
        </div>
      </div>
    </section>
  );
};
