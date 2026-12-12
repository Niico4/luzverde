'use client';

import { Alert, Button } from '@heroui/react';
import { IconAlertTriangle, IconRefresh } from '@tabler/icons-react';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

import { cn } from '@/lib/cn';
import type { MaintenanceStatus } from '@/modules/finance/maintenance-contracts';

interface MaintenanceNoticeProps {
  status: MaintenanceStatus;
  description: string;
}

export const MaintenanceNotice = ({
  status,
  description,
}: MaintenanceNoticeProps) => {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  if (status === 'succeeded') return null;

  const retry = () => {
    startTransition(() => {
      router.refresh();
    });
  };

  return (
    <Alert
      status="warning"
      className="rounded-2xl border border-border bg-surface p-4"
    >
      <Alert.Indicator className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-warning-soft text-warning-soft-foreground">
        <IconAlertTriangle size={22} strokeWidth={1.75} aria-hidden="true" />
      </Alert.Indicator>

      <Alert.Content className="min-w-0 space-y-2">
        <Alert.Title className="typography--body-sm font-semibold text-foreground">
          No pudimos confirmar la actualización
        </Alert.Title>

        <Alert.Description className="typography--body-xs leading-relaxed text-muted">
          {description}
        </Alert.Description>

        <Button
          size="sm"
          variant="ghost"
          isPending={isPending}
          onPress={retry}
          className="-ml-2 min-h-11 text-accent"
        >
          <IconRefresh
            size={16}
            strokeWidth={1.75}
            aria-hidden="true"
            className={cn(isPending && 'motion-safe:animate-spin')}
          />

          {isPending ? 'Actualizando...' : 'Reintentar actualización'}
        </Button>
      </Alert.Content>
    </Alert>
  );
};
