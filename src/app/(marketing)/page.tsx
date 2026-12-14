import type { Metadata } from 'next';

import { LandingBenefits } from './_components/landing-benefits';
import { LandingCTA } from './_components/landing-cta';
import { LandingFooter } from './_components/landing-footer';
import { LandingHeader } from './_components/landing-header';
import { LandingHero } from './_components/landing-hero';
import { ProductPreview } from './_components/product-preview';

export const metadata: Metadata = {
  title: 'Organiza tus compromisos financieros',
  description:
    'Organiza tus pagos, cobros e ingresos con LuzVerde. Anticipa tus próximos compromisos financieros, consulta tus vencimientos y recibe recordatorios.',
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
