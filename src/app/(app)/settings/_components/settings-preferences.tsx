import { Card, Typography } from '@heroui/react';

import { NotificationPreferences } from '@/modules/notifications/notification-preferences';

interface SettingsPreferencesProps {
  emailEnabled: boolean;
}

export const SettingsPreferences = ({
  emailEnabled,
}: SettingsPreferencesProps) => {
  return (
    <section
      aria-labelledby="settings-preferences"
      className="min-w-0 space-y-3"
    >
      <Typography type="h2" id="settings-preferences">
        Preferencias
      </Typography>

      <Card className="min-w-0">
        <Card.Content>
          <NotificationPreferences
            key={String(emailEnabled)}
            emailEnabled={emailEnabled}
          />
        </Card.Content>
      </Card>
    </section>
  );
};
