import type { Metadata } from 'next';

import { LandingBenefits } from './_components/landing-benefits';
import { LandingCTA } from './_components/landing-cta';
import { LandingFooter } from './_components/landing-footer';
import { LandingHeader } from './_components/landing-header';
import { LandingHero } from './_components/landing-hero';
import { ProductPreview } from './_components/product-preview';

const title = 'LuzVerde — Ten claro lo que viene.';

const description =
  'Organiza tus pagos, cobros e ingresos en un solo lugar. Anticipa tus próximos compromisos financieros con LuzVerde, gratis y sin conectar tus cuentas bancarias.';

const isProduction = process.env.VERCEL_ENV === 'production';

export const metadata: Metadata = {
  metadataBase: new URL('https://luzverde.nicoo.dev'),

  title: {
    absolute: title,
  },

  description,

  alternates: {
    canonical: '/',
  },

  openGraph: {
    type: 'website',
    locale: 'es_CO',
    url: '/',
    siteName: 'LuzVerde',
    title,
    description,
  },

  twitter: {
    card: 'summary_large_image',
    title,
    description,
  },

  robots: {
    index: isProduction,
    follow: isProduction,
  },
};

export default function HomePage() {
  return (
    <>
      <LandingHeader />

      <main className="mx-auto flex w-full max-w-5xl min-w-0 flex-1 flex-col pb-16 sm:pb-24">
        <LandingHero />

        <ProductPreview />

        <LandingBenefits />

        <LandingCTA />
      </main>

      <LandingFooter />
    </>
  );
}
