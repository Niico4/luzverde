import type { Metadata } from 'next';

import { requireUser } from '@/modules/auth/session';
import { getNotificationPreferences } from '@/modules/notifications/queries';

import { SettingsAccount } from './_components/settings-account';
import { SettingsHeader } from './_components/settings-header';
import { SettingsPreferences } from './_components/settings-preferences';
import { SettingsSupport } from './_components/settings-support';

export const metadata: Metadata = {
  title: 'Ajustes',
};

export default async function SettingsPage() {
  const user = await requireUser();
  const preferences = await getNotificationPreferences();

  return (
    <div className="@container flex min-w-0 flex-col gap-6 pb-6">
      <SettingsHeader />

      <SettingsAccount user={user} />

      <SettingsPreferences emailEnabled={preferences.email_enabled} />

      <SettingsSupport />
    </div>
  );
}
