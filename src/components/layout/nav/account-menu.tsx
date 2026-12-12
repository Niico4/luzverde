'use client';

import {
  Avatar,
  Button,
  Dropdown,
  Header,
  Label,
  Separator,
} from '@heroui/react';
import {
  IconChevronDown,
  IconLogout,
  IconSettings,
  IconUser,
} from '@tabler/icons-react';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { RouterProvider } from 'react-aria-components';

import { useSignOut } from '@/modules/auth/auth-session-provider';
import type { SessionUser } from '@/modules/auth/session';

export interface AccountMenuProps {
  user: Pick<
    SessionUser,
    'firstName' | 'lastName' | 'fullName' | 'email' | 'avatarUrl'
  >;
}

export const AccountMenu = ({ user }: AccountMenuProps) => {
  const router = useRouter();
  const { pending, signOut } = useSignOut();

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
    <RouterProvider navigate={(href) => router.push(href as Route)}>
      <Dropdown>
        <Button
          variant="ghost"
          isDisabled={pending}
          aria-label={
            pending ? 'Cerrando sesión' : `Menú de cuenta de ${fullName}`
          }
          className="size-11 min-w-0 shrink-0 gap-1 rounded-full border border-border bg-surface px-0 data-[hovered=true]:bg-default lg:w-auto lg:px-1.5"
        >
          <Avatar color="accent" variant="soft" className="size-8 shrink-0">
            {avatarUrl && <Avatar.Image src={avatarUrl} alt="" />}

            <Avatar.Fallback>{initials}</Avatar.Fallback>
          </Avatar>

          <IconChevronDown
            size={14}
            strokeWidth={1.75}
            aria-hidden="true"
            className="hidden shrink-0 text-muted lg:block"
          />
        </Button>

        <Dropdown.Popover
          placement="bottom end"
          className="w-64 max-w-[calc(100vw-2rem)]"
        >
          <Dropdown.Menu
            aria-label="Opciones de cuenta"
            onAction={(key) => {
              if (key === 'sign-out') signOut();
            }}
          >
            <Dropdown.Section>
              <Header className="space-y-1 px-2 py-2">
                <p className="typography--body-sm truncate font-semibold">
                  {fullName}
                </p>

                <p className="typography--body-xs wrap-anywhere text-muted">
                  {email}
                </p>
              </Header>

              <Dropdown.Item
                id="profile"
                href="/settings/profile"
                textValue="Mi perfil"
              >
                <IconUser size={18} strokeWidth={1.75} aria-hidden="true" />

                <Label className="typography--body-sm">Mi perfil</Label>
              </Dropdown.Item>

              <Dropdown.Item id="settings" href="/settings" textValue="Ajustes">
                <IconSettings size={18} strokeWidth={1.75} aria-hidden="true" />

                <Label className="typography--body-sm">Ajustes</Label>
              </Dropdown.Item>
            </Dropdown.Section>

            <Separator />

            <Dropdown.Item
              id="sign-out"
              textValue="Cerrar sesión"
              isDisabled={pending}
            >
              <IconLogout size={18} strokeWidth={1.75} aria-hidden="true" />

              <Label className="typography--body-sm">
                {pending ? 'Cerrando sesión...' : 'Cerrar sesión'}
              </Label>
            </Dropdown.Item>
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown>
    </RouterProvider>
  );
};
