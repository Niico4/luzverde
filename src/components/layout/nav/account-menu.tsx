'use client';

import { Avatar, Button, Dropdown, Header, Label } from '@heroui/react';
import {
  IconChevronDown,
  IconLogout,
  IconMessageReport,
  IconSettings,
  IconUser,
} from '@tabler/icons-react';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { RouterProvider } from 'react-aria-components';

import { useSignOut } from '@/modules/auth/auth-session-provider';
import type { SessionUser } from '@/modules/auth/session';
import { FeedbackDialog } from '@/modules/feedback/feedback-dialog';

export interface AccountMenuProps {
  user: Pick<
    SessionUser,
    'firstName' | 'lastName' | 'fullName' | 'email' | 'avatarUrl'
  >;
}

export const AccountMenu = ({ user }: AccountMenuProps) => {
  const router = useRouter();
  const { pending, signOut } = useSignOut();

  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);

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
            className="gap-1"
            onAction={(key) => {
              if (pending) return;

              switch (key) {
                case 'feedback':
                  setIsFeedbackOpen(true);
                  break;

                case 'sign-out':
                  signOut();
                  break;
              }
            }}
          >
            <Dropdown.Section>
              <Header className="flex min-w-0 items-center gap-3 px-2 py-3">
                <Avatar
                  color="accent"
                  variant="soft"
                  className="size-10 shrink-0"
                >
                  {avatarUrl && <Avatar.Image src={avatarUrl} alt="" />}

                  <Avatar.Fallback>{initials}</Avatar.Fallback>
                </Avatar>

                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="typography--body-sm truncate font-semibold text-foreground">
                    {fullName}
                  </p>

                  <p className="typography--body-xs truncate text-muted">
                    {email}
                  </p>
                </div>
              </Header>

              <Dropdown.Item
                id="profile"
                href="/settings/profile"
                textValue="Mi perfil"
                className="flex min-h-10 items-center gap-3 px-2"
              >
                <Label className="typography--body-sm flex-1">Mi perfil</Label>

                <IconUser
                  size={18}
                  strokeWidth={1.75}
                  className="shrink-0 text-muted"
                  aria-hidden="true"
                />
              </Dropdown.Item>

              <Dropdown.Item
                id="settings"
                href="/settings"
                textValue="Ajustes"
                className="flex min-h-10 items-center gap-3 px-2"
              >
                <Label className="typography--body-sm flex-1">Ajustes</Label>

                <IconSettings
                  size={18}
                  strokeWidth={1.75}
                  className="shrink-0 text-muted"
                  aria-hidden="true"
                />
              </Dropdown.Item>

              <Dropdown.Item
                id="feedback"
                textValue="Enviar comentarios"
                isDisabled={pending}
                className="flex min-h-10 items-center gap-3 px-2"
              >
                <Label className="typography--body-sm flex-1">
                  Enviar comentarios
                </Label>

                <IconMessageReport
                  size={18}
                  strokeWidth={1.75}
                  className="shrink-0 text-muted"
                  aria-hidden="true"
                />
              </Dropdown.Item>
            </Dropdown.Section>

            <Dropdown.Item
              id="sign-out"
              variant="danger"
              textValue="Cerrar sesión"
              isDisabled={pending}
              className="flex min-h-10 items-center gap-3 px-2"
            >
              <Label className="typography--body-sm flex-1 text-red-600">
                {pending ? 'Cerrando sesión…' : 'Cerrar sesión'}
              </Label>

              <IconLogout
                size={18}
                strokeWidth={1.75}
                className="shrink-0 text-red-600"
                aria-hidden="true"
              />
            </Dropdown.Item>
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown>

      <FeedbackDialog
        isOpen={isFeedbackOpen}
        onOpenChange={setIsFeedbackOpen}
      />
    </RouterProvider>
  );
};
