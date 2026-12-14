import { Card, Separator } from '@heroui/react';
import { IconBell, IconCategory } from '@tabler/icons-react';

import type { SessionUser } from '@/modules/auth/session';

import { SettingsNavigationItem } from './settings-navigation-item';
import { SettingsProfile } from './settings-profile';
import { SettingsSignOut } from './settings-sign-out';

interface SettingsAccountProps {
  user: Pick<
    SessionUser,
    'firstName' | 'lastName' | 'fullName' | 'email' | 'avatarUrl'
  >;
}

export const SettingsAccount = ({ user }: SettingsAccountProps) => {
  return (
    <section aria-label="Configuración de la cuenta" className="min-w-0">
      <Card className="min-w-0 p-2">
        <Card.Content className="gap-0">
          <SettingsProfile user={user} />

          <Separator />

          <SettingsNavigationItem
            title="Categorías"
            description="Organiza tus ingresos y obligaciones."
            icon={IconCategory}
            href="/settings/categories"
          />

          <Separator />

          <SettingsNavigationItem
            title="Notificaciones"
            description="Consulta tus recordatorios y avisos."
            icon={IconBell}
            href="/notifications"
          />

          <Separator />

          <SettingsSignOut />
        </Card.Content>
      </Card>
    </section>
  );
};
