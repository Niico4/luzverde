/** biome-ignore-all lint/performance/noImgElement: Brand SVGs are served directly as static assets without image optimization. */

import type { Route } from 'next';
import Link from 'next/link';

import { cn } from '@/lib/cn';

const brandVariants = {
  carbon: 'carbon',
  black: 'negro',
  white: 'blanco',
  green: 'verde',
  'deep-green': 'verde-profundo',
} as const;

const brandSizes = {
  sm: {
    root: 'gap-2',
    symbol: 'size-8',
    wordmark: 'h-5',
  },
  md: {
    root: 'gap-2.5',
    symbol: 'size-10',
    wordmark: 'h-6',
  },
  lg: {
    root: 'gap-3',
    symbol: 'size-12',
    wordmark: 'h-7',
  },
} as const;

interface BrandMarkProps {
  appearance?: 'full' | 'symbol' | 'wordmark';
  variant?: keyof typeof brandVariants;
  size?: keyof typeof brandSizes;
  href?: Route;
  className?: string;
}

export const BrandMark = ({
  appearance = 'full',
  variant = 'carbon',
  size = 'md',
  href = '/',
  className,
}: BrandMarkProps) => {
  const color = brandVariants[variant];
  const sizes = brandSizes[size];

  return (
    <Link
      href={href}
      aria-label="LuzVerde"
      className={cn(
        'inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2',
        variant === 'white'
          ? 'focus-visible:outline-accent-foreground'
          : 'focus-visible:outline-focus',
        appearance === 'full' && sizes.root,
        className,
      )}
    >
      {appearance !== 'wordmark' && (
        <img
          src={`/brand/luzverde-isotipo-${color}.svg`}
          alt=""
          className={cn('shrink-0', sizes.symbol)}
        />
      )}

      {appearance !== 'symbol' && (
        <img
          src={`/brand/luzverde-wordmark-${color}.svg`}
          alt=""
          className={cn('w-auto shrink-0', sizes.wordmark)}
        />
      )}
    </Link>
  );
};
