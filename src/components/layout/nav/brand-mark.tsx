import Image from 'next/image';
import Link from 'next/link';

import { cn } from '@/lib/cn';

interface BrandMarkProps {
  compact?: boolean;
  href?: string;
  className?: string;
  labelClassName?: string;
}

export const BrandMark = ({
  compact = false,
  href = '/',
  className,
  labelClassName,
}: BrandMarkProps) => {
  return (
    <Link
      href={href}
      aria-label="LuzVerde"
      className={cn(
        'inline-flex min-h-11 items-center gap-2.5 rounded-lg',
        className,
      )}
    >
      <Image
        src="/brand/luzverde-symbol.png"
        alt=""
        width={40}
        height={40}
        className="size-10 shrink-0 rounded-xl"
        priority
      />

      {!compact && (
        <span
          className={cn(
            'text-accent text-xl font-bold tracking-tight',
            labelClassName,
          )}
        >
          LuzVerde
        </span>
      )}
    </Link>
  );
};
