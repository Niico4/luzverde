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
import { useTransition } from 'react';
import { RouterProvider } from 'react-aria-components';

import type { SessionUser } from '@/modules/auth/session';
import { signOutCurrentDevice } from '@/modules/auth/sign-out';

export interface AccountMenuProps {
  user: Pick<
    SessionUser,
    'firstName' | 'lastName' | 'fullName' | 'email' | 'avatarUrl'
  >;
}

export const AccountMenu = ({ user }: AccountMenuProps) => {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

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
          className="data-[hovered=true]:bg-accent/5 h-auto min-h-11 max-w-full min-w-0 justify-start gap-2.5 rounded-xl bg-transparent px-1 py-1 lg:max-w-44 lg:rounded-full lg:px-2"
        >
          <Avatar color="accent" variant="soft" className="size-10 shrink-0">
            {avatarUrl && <Avatar.Image src={avatarUrl} alt="" />}

            <Avatar.Fallback>{initials}</Avatar.Fallback>
          </Avatar>

          <span className="min-w-0 text-left">
            <span className="typography typography--body-xs text-muted block lg:hidden">
              Mi cuenta
            </span>

            <span className="typography typography--body-sm block truncate font-semibold lg:hidden">
              {pending ? 'Cerrando sesión…' : fullName}
            </span>

            <span className="typography typography--body-sm hidden truncate font-semibold lg:block">
              {pending ? 'Cerrando sesión…' : firstName || fullName}
            </span>
          </span>

          <IconChevronDown
            size={16}
            strokeWidth={1.75}
            aria-hidden="true"
            className="text-muted shrink-0"
          />
        </Button>

        <Dropdown.Popover
          placement="bottom"
          className="w-64 max-w-[calc(100vw-2rem)]"
        >
          <Dropdown.Menu
            aria-label="Opciones de cuenta"
            onAction={(key) => {
              if (key !== 'sign-out') return;

              startTransition(async () => {
                await signOutCurrentDevice();
              });
            }}
          >
            <Dropdown.Section>
              <Header className="space-y-1 px-2 py-2">
                <p className="typography typography--body-sm truncate font-semibold">
                  {fullName}
                </p>

                <p className="typography typography--body-xs text-muted wrap-anywhere">
                  {email}
                </p>
              </Header>

              <Dropdown.Item
                id="profile"
                href="/settings/profile"
                textValue="Mi perfil"
              >
                <IconUser size={18} strokeWidth={1.75} aria-hidden="true" />

                <Label className="typography typography--body-sm">
                  Mi perfil
                </Label>
              </Dropdown.Item>

              <Dropdown.Item id="settings" href="/settings" textValue="Ajustes">
                <IconSettings size={18} strokeWidth={1.75} aria-hidden="true" />

                <Label className="typography typography--body-sm">
                  Ajustes
                </Label>
              </Dropdown.Item>
            </Dropdown.Section>

            <Separator />

            <Dropdown.Item
              id="sign-out"
              variant="danger"
              textValue="Cerrar sesión"
            >
              <IconLogout size={18} strokeWidth={1.75} aria-hidden="true" />

              <Label className="typography typography--body-sm">
                Cerrar sesión
              </Label>
            </Dropdown.Item>
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown>
    </RouterProvider>
  );
};
