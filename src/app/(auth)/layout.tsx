import { BrandMark } from '@/components/layout/nav/brand-mark';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-surface sm:bg-surface-subtle sm:py-8">
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col bg-surface sm:rounded-3xl sm:border sm:border-line pl-[calc(var(--safe-left)+1.25rem)] pr-[calc(var(--safe-right)+1.25rem)] pb-[calc(var(--safe-bottom)+2.5rem)] pt-[calc(var(--safe-top)+1.5rem)]">
        <div className="mb-8 flex items-center justify-between border-b border-line pb-4">
          <BrandMark />
        </div>
        <div className="flex flex-1 flex-col justify-start">{children}</div>
        <p className="mt-10 text-center text-xs text-ink-faint">
          Tus datos financieros son privados y solo tú puedes verlos.
        </p>
      </div>
    </div>
  );
}
