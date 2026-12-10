import { Toast } from '@heroui/react';
import type { Metadata, Viewport } from 'next';
import { DM_Sans } from 'next/font/google';

import { cn } from '@/lib/cn';

import './globals.css';

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-dm-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'LuzVerde — Finanzas personales con claridad',
    template: '%s · LuzVerde',
  },
  description:
    'Organiza créditos, cuentas por pagar y cobrar, ingresos y recordatorios en un solo lugar.',
  applicationName: 'LuzVerde',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'LuzVerde',
    statusBarStyle: 'default',
  },
  icons: {
    icon: [
      { url: '/icons/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180' }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#00866A',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className={cn(dmSans.variable, 'light')} data-theme="light">
      <body>
        {children}
        <Toast.Provider placement="bottom end" />
      </body>
    </html>
  );
}
