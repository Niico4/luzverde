'use client';

import { RouteError } from '@/components/route-error';

export default function AppError({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto max-w-lg px-4 pt-3">
      <RouteError retry={retry} />
    </main>
  );
}
