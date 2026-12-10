"use client";

import { useTransition } from "react";
import { Button } from "./button";
import { Card } from "./card";

export function RouteError({ retry }: { retry: () => void }) {
  const [pending, startTransition] = useTransition();
  return (
    <Card className="space-y-4">
      <div role="alert">
        <h1 className="text-lg font-semibold">No pudimos cargar esta pantalla</h1>
        <p className="mt-1 text-sm text-ink-soft">Comprueba tu conexión y vuelve a intentarlo.</p>
      </div>
      <Button disabled={pending} aria-busy={pending} onClick={() => startTransition(retry)}>
        {pending ? "Reintentando…" : "Reintentar"}
      </Button>
    </Card>
  );
}
