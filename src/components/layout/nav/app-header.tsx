import { AccountMenu, type AccountMenuProps } from './account-menu';
import { BrandMark } from './brand-mark';
import { NotificationLink } from './notification-link';
import { PrimaryNav } from './primary-nav';

interface AppHeaderProps extends AccountMenuProps {
  unreadCount: number;
}

export const AppHeader = ({ user, unreadCount }: AppHeaderProps) => {
  return (
    <header className="border-border bg-surface sticky top-0 z-30 mx-auto grid w-full max-w-3xl items-center gap-3 border-b px-4 py-2 lg:static lg:z-auto lg:max-w-352 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-6 lg:border-0 lg:bg-transparent lg:px-0 lg:pt-4 lg:pb-4">
      <div className="hidden min-w-0 lg:block">
        <BrandMark href="/dashboard" />
      </div>

      <PrimaryNav />

      <div className="flex min-w-0 items-center justify-between gap-3 lg:max-w-full lg:flex-row-reverse lg:justify-self-end">
        <AccountMenu user={user} />

        <NotificationLink unreadCount={unreadCount} />
      </div>
    </header>
  );
};
