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
    <div className="flex min-h-dvh flex-col bg-[#eff3ee] lg:px-[max(1.5rem,var(--safe-left),var(--safe-right))] lg:pb-6">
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
        className="mx-auto w-full min-w-0 max-w-(--app-mobile-width) flex-1 bg-surface pt-4 pr-[calc(var(--safe-right)+1rem)] pb-[calc(var(--safe-bottom)+112px)] pl-[calc(var(--safe-left)+1rem)] lg:max-w-[88rem] lg:rounded-3xl lg:px-8 lg:py-7 lg:[&>*]:mx-auto lg:[&>*]:max-w-[58rem] lg:[&>.dashboard]:max-w-none"
      >
        {children}
      </main>
    </div>
  );
}
