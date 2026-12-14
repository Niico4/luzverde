import {
  IconArrowDownLeft,
  IconArrowUpRight,
  IconCalendarEvent,
} from '@tabler/icons-react';

const benefits = [
  {
    title: 'Organiza tus pagos',
    description: 'Ten presentes tus créditos, cuotas y cuentas por pagar.',
    icon: IconArrowUpRight,
  },
  {
    title: 'Recuerda tus cobros',
    description:
      'Consulta cuánto te deben y lleva un historial de lo que recibes.',
    icon: IconArrowDownLeft,
  },
  {
    title: 'Anticipa tus compromisos',
    description:
      'Consulta tus ingresos esperados, vencimientos y recordatorios.',
    icon: IconCalendarEvent,
  },
] as const;

export const LandingBenefits = () => {
  return (
    <section
      aria-labelledby="benefits-title"
      className="flex w-full flex-col gap-10 py-16 sm:gap-12 sm:py-20"
    >
      <div className="mx-auto flex max-w-xl flex-col items-center gap-4 text-center">
        <span className="typography--body-sm font-medium text-accent">
          Claridad en tu día a día
        </span>

        <h2 id="benefits-title" className="typography--h1 text-balance">
          Menos cosas en tu cabeza.
        </h2>

        <p className="typography--body max-w-md text-pretty text-muted">
          No necesitas recordar cada cuota, fecha o compromiso. LuzVerde lo
          organiza por ti.
        </p>
      </div>

      <div className="mx-auto grid w-full max-w-4xl grid-cols-1 gap-8 md:grid-cols-3">
        {benefits.map(({ title, description, icon: Icon }) => (
          <div
            key={title}
            className="flex min-w-0 flex-col items-center gap-4 text-center"
          >
            <div className="flex size-12 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <Icon aria-hidden="true" size={24} stroke={1.75} />
            </div>

            <div className="flex flex-col items-center gap-2">
              <h3 className="typography--h4 text-balance">{title}</h3>

              <p className="typography--body-sm max-w-64 text-pretty text-muted">
                {description}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
