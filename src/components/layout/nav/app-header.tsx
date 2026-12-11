import { AccountMenu, type AccountMenuProps } from './account-menu';
import { BrandMark } from './brand-mark';
import { CreateMenu } from './create-menu';
import { NotificationLink } from './notification-link';
import { PrimaryNav } from './primary-nav';

interface AppHeaderProps extends AccountMenuProps {
  unreadCount: number;
}

export const AppHeader = ({ user, unreadCount }: AppHeaderProps) => {
  return (
    <header className="bg-background sticky top-0 z-30 mx-auto grid w-full max-w-3xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-3 lg:static lg:z-auto lg:max-w-352 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-4 lg:bg-transparent lg:px-0 lg:py-4">
      <div className="min-w-0 justify-self-start">
        <BrandMark
          appearance="wordmark"
          href="/dashboard"
          className="max-lg:[&_img]:h-5"
        />
      </div>

      <PrimaryNav />

      <div className="flex items-center justify-end gap-2">
        <CreateMenu />
        <NotificationLink unreadCount={unreadCount} />
        <AccountMenu user={user} />
      </div>
    </header>
  );
};
