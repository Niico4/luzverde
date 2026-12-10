'use client';

import { Button, Card } from '@heroui/react';
import { useTransition } from 'react';

export function RouteError({ retry }: { retry: () => void }) {
  const [pending, startTransition] = useTransition();

  return (
    <Card className="gap-4">
      <div role="alert" className="space-y-1">
        <h1 className="typography--h2 font-semibold">
          No pudimos cargar esta pantalla
        </h1>

        <p className="typography--body-sm text-muted">
          Inténtalo nuevamente en unos instantes.
        </p>
      </div>

      <Button isPending={pending} onPress={() => startTransition(retry)}>
        {pending ? 'Reintentando…' : 'Reintentar'}
      </Button>
    </Card>
  );
}
