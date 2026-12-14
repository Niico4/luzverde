import { Typography } from '@heroui/react';
import { type Icon, IconChevronRight } from '@tabler/icons-react';
import type { Route } from 'next';
import Link from 'next/link';

interface SettingsNavigationItemProps {
  title: string;
  description: string;
  icon: Icon;
  href: Route;
}

export const SettingsNavigationItem = ({
  title,
  description,
  icon: ItemIcon,
  href,
}: SettingsNavigationItemProps) => {
  return (
    <Link
      href={href}
      className="flex min-h-16 min-w-0 items-center gap-3 rounded-xl p-3 hover:bg-surface-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus motion-safe:transition-colors"
    >
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-secondary text-muted">
        <ItemIcon size={22} strokeWidth={1.75} aria-hidden="true" />
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <Typography type="body" weight="medium" className="wrap-break-word">
          {title}
        </Typography>

        <Typography type="body-sm" color="muted" className="wrap-break-word">
          {description}
        </Typography>
      </div>

      <IconChevronRight
        size={18}
        strokeWidth={1.75}
        className="shrink-0 text-muted"
        aria-hidden="true"
      />
    </Link>
  );
};
