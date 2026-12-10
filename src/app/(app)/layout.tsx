import type { ReactNode } from 'react';

import { AppHeader } from '@/components/layout/nav/app-header';
import { requireUser } from '@/modules/auth/session';
import { ensureFreshFinancialState } from '@/modules/finance/maintenance';
import { getUnreadNotificationCount } from '@/modules/notifications/queries';

interface AppLayoutProps {
  children: ReactNode;
}

export default async function AppLayout({ children }: AppLayoutProps) {
  const user = await requireUser();

  await ensureFreshFinancialState();

  const unreadCount = await getUnreadNotificationCount();

  return (
    <div className="bg-background flex min-h-dvh flex-col lg:px-6 lg:pb-6">
      <AppHeader
        user={{
          firstName: user.firstName,
          lastName: user.lastName,
          fullName: user.fullName,
          email: user.email,
          avatarUrl: user.avatarUrl,
        }}
        unreadCount={unreadCount}
      />

      <main
        id="contenido"
        tabIndex={-1}
        className="bg-surface mx-auto w-full max-w-3xl min-w-0 flex-1 px-4 pt-4 pb-28 lg:max-w-352 lg:rounded-3xl lg:px-8 lg:py-7 lg:*:mx-auto lg:*:max-w-232 lg:[&>.dashboard]:max-w-none"
      >
        {children}
      </main>
    </div>
  );
}
