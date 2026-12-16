import type { ReactNode } from 'react';

import { AppHeader } from '@/components/layout/nav/app-header';
import { AuthSessionProvider } from '@/modules/auth/auth-session-provider';
import { requireUser } from '@/modules/auth/session';
import { getUnreadNotificationCount } from '@/modules/notifications/queries';

interface AppLayoutProps {
  children: ReactNode;
}

export default async function AppLayout({ children }: AppLayoutProps) {
  const user = await requireUser();

  const notificationSummary = await getUnreadNotificationCount();

  return (
    <AuthSessionProvider>
      <div className="flex min-h-dvh flex-col bg-background lg:px-6 lg:pb-6">
        <AppHeader
          user={{
            firstName: user.firstName,
            lastName: user.lastName,
            fullName: user.fullName,
            email: user.email,
            avatarUrl: user.avatarUrl,
          }}
          notificationSummary={notificationSummary}
        />

        <main
          id="contenido"
          tabIndex={-1}
          className="mx-auto w-full max-w-3xl min-w-0 flex-1 px-4 pt-4 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] lg:max-w-352 lg:px-0 lg:pt-2 lg:pb-0 lg:*:mx-auto lg:*:max-w-232 lg:[&>.dashboard]:max-w-none"
        >
          {children}
        </main>
      </div>
    </AuthSessionProvider>
  );
}
