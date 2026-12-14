import { Avatar, Typography } from '@heroui/react';
import { IconChevronRight } from '@tabler/icons-react';
import Link from 'next/link';

import type { SessionUser } from '@/modules/auth/session';

interface SettingsProfileProps {
  user: Pick<
    SessionUser,
    'firstName' | 'lastName' | 'fullName' | 'email' | 'avatarUrl'
  >;
}

export const SettingsProfile = ({ user }: SettingsProfileProps) => {
  const { firstName, lastName, fullName, email, avatarUrl } = user;

  const initials =
    [firstName, lastName]
      .filter(Boolean)
      .map((name) => name.trim().charAt(0))
      .join('')
      .toUpperCase() ||
    fullName.charAt(0).toUpperCase() ||
    'U';

  return (
    <Link
      href="/settings/profile"
      aria-label={`Editar perfil de ${fullName}`}
      className="flex min-w-0 items-center gap-3 rounded-xl p-3 hover:bg-surface-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus motion-safe:transition-colors"
    >
      <Avatar color="accent" variant="soft" className="size-14 shrink-0">
        {avatarUrl && <Avatar.Image src={avatarUrl} alt="" />}

        <Avatar.Fallback>{initials}</Avatar.Fallback>
      </Avatar>

      <div className="min-w-0 flex-1 space-y-1">
        <Typography type="h3" weight="semibold" className="wrap-break-word">
          {fullName}
        </Typography>

        <p className="typography--body-sm wrap-anywhere text-muted">{email}</p>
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
