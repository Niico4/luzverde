'use client';

import { Tabs } from '@heroui/react';
import {
  IconCalendarEvent,
  IconHome,
  IconListDetails,
  IconWallet,
} from '@tabler/icons-react';
import Image from 'next/image';

const previews = [
  {
    id: 'dashboard',
    label: 'Panorama',
    title: 'Entiende tu panorama financiero.',
    description:
      'Consulta tus obligaciones y anticipa cómo se distribuyen tus próximos compromisos.',
    image: '/images/product/01-dashboard.webp',
    alt: 'Dashboard de LuzVerde con obligaciones y proyección financiera',
    icon: IconHome,
  },
  {
    id: 'agenda',
    label: 'Agenda',
    title: 'Anticipa tus próximos compromisos.',
    description:
      'Consulta qué debes pagar, cobrar o recibir durante los próximos días.',
    image: '/images/product/02-agenda.webp',
    alt: 'Agenda semanal y próximos vencimientos en LuzVerde',
    icon: IconCalendarEvent,
  },
  {
    id: 'obligations',
    label: 'Obligaciones',
    title: 'Organiza lo que debes pagar y cobrar.',
    description:
      'Mantén tus créditos, cuotas y cuentas pendientes en un solo lugar.',
    image: '/images/product/03-obligations.webp',
    alt: 'Listado de cuentas, créditos y obligaciones en LuzVerde',
    icon: IconListDetails,
  },
  {
    id: 'payments',
    label: 'Seguimiento',
    title: 'Conoce cuánto has pagado y cuánto te falta.',
    description:
      'Consulta saldos pendientes, vencimientos y el historial de tus pagos.',
    image: '/images/product/04-payments.webp',
    alt: 'Detalle de una cuenta con saldo pendiente e historial de pagos',
    icon: IconWallet,
  },
] as const;

export const ProductPreview = () => {
  return (
    <section aria-label="Conoce LuzVerde" className="w-full min-w-0">
      <Tabs
        defaultSelectedKey="dashboard"
        variant="primary"
        className="flex w-full min-w-0 flex-col gap-6"
      >
        <Tabs.ListContainer className="mx-auto w-full max-w-2xl">
          <Tabs.List
            aria-label="Vistas del producto"
            className="grid w-full grid-cols-2 gap-1 sm:grid-cols-4"
          >
            {previews.map(({ id, label, icon: Icon }) => (
              <Tabs.Tab
                id={id}
                key={id}
                className="w-full min-w-0 gap-2 whitespace-nowrap"
              >
                <Icon
                  aria-hidden="true"
                  className="shrink-0"
                  size={18}
                  stroke={1.75}
                />

                {label}

                <Tabs.Indicator />
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs.ListContainer>

        {previews.map(({ id, title, description, image, alt }) => (
          <Tabs.Panel id={id} key={id} className="w-full min-w-0 p-0">
            <figure className="flex flex-col gap-6">
              <div className="rounded-3xl bg-accent-soft p-2 sm:p-4 lg:p-6">
                <div className="overflow-hidden rounded-xl border border-border shadow-sm sm:rounded-2xl">
                  <Image
                    src={image}
                    alt={alt}
                    width={2048}
                    height={1280}
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 90vw, 960px"
                    className="h-auto w-full"
                  />
                </div>
              </div>

              <figcaption className="mx-auto flex max-w-xl flex-col items-center gap-2 text-center">
                <h2 className="typography--h4">{title}</h2>

                <p className="typography--body-sm text-muted">{description}</p>

                <span className="typography--body-xs text-muted">
                  Interfaz real de LuzVerde con datos de demostración.
                </span>
              </figcaption>
            </figure>
          </Tabs.Panel>
        ))}
      </Tabs>
    </section>
  );
};
