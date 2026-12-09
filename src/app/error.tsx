"use client";

import { RouteError } from "@/components/ui/route-error";

export default function AppError({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto max-w-lg px-4 pt-[calc(var(--safe-top)+0.75rem)]">
      <RouteError retry={retry} />
    </main>
  );
}
