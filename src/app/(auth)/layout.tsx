import { BrandMark } from '@/components/layout/nav/brand-mark';
import { cn } from '@/lib/cn';

import styles from './auth-layout.module.css';
import { AuthIllustration } from './components/auth-illustration';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-dvh bg-surface lg:grid-cols-[minmax(0,46%)_minmax(0,1fr)]">
      <aside className="hidden min-w-0 p-4 lg:flex">
        <div className="relative flex min-h-0 flex-1 flex-col justify-center overflow-hidden rounded-3xl rounded-tl-none bg-accent bg-linear-to-br from-black/20 to-transparent px-8 py-16 text-accent-foreground xl:px-14">
          <header className={styles.brandNotch}>
            <BrandMark appearance="wordmark" size="md" />
          </header>

          <div className="relative mx-auto flex w-full max-w-120 flex-col gap-10">
            <div className="space-y-4">
              <p className="typography--display font-semibold">
                Ten claro
                <br />
                lo que viene.
              </p>

              <p className="typography--body max-w-md text-accent-foreground/85">
                Organiza lo que debes pagar, cobrar y recibir, sin tener que
                recordarlo todo.
              </p>
            </div>

            <AuthIllustration />
          </div>
        </div>
      </aside>

      <main className="flex min-w-0 flex-col bg-accent bg-linear-to-br from-black/20 to-transparent p-3 lg:min-h-dvh lg:justify-center lg:bg-surface lg:bg-none lg:px-10 lg:py-12 xl:px-16">
        <header className={cn(styles.mobileTop, 'shrink-0 lg:hidden')}>
          <div className={styles.mobileBrand}>
            <BrandMark appearance="wordmark" variant="white" size="sm" />
          </div>
        </header>

        <div
          className={cn(
            styles.mobileSurface,
            'flex min-w-0 flex-1 flex-col bg-surface px-5 py-8 sm:px-8 lg:flex-none lg:bg-transparent lg:p-0',
          )}
        >
          <div className="mx-auto flex w-full max-w-105 flex-1 flex-col justify-center lg:flex-none">
            <div>{children}</div>
          </div>
        </div>
      </main>
    </div>
  );
}
