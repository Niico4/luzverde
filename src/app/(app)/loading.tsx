import { Card, Skeleton, Typography } from '@heroui/react';

export default function Loading() {
  return (
    <Card className="gap-4" role="status">
      <Typography type="body-sm" color="muted" weight="medium">
        Cargando pantalla…
      </Typography>

      <div className="space-y-3" aria-hidden="true">
        <Skeleton className="h-6 w-2/3 rounded-lg" />
        <Skeleton className="h-16 rounded-2xl" />
      </div>
    </Card>
  );
}
