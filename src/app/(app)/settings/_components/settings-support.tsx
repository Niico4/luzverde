'use client';

import { Button, Card, Typography } from '@heroui/react';
import { IconChevronRight, IconMessageReport } from '@tabler/icons-react';
import { useState } from 'react';

import { FeedbackDialog } from '@/modules/feedback/feedback-dialog';

export const SettingsSupport = () => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <section aria-labelledby="settings-support" className="min-w-0 space-y-3">
      <Typography type="h2" id="settings-support">
        Ayuda y soporte
      </Typography>

      <Card className="min-w-0 p-2">
        <Card.Content className="gap-0 p-0">
          <Button
            variant="ghost"
            onPress={() => setIsOpen(true)}
            className="h-auto min-h-16 w-full min-w-0 justify-start gap-3 rounded-xl p-2 text-left whitespace-normal"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-secondary text-muted">
              <IconMessageReport
                size={22}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </span>

            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="typography--body font-medium text-foreground">
                Enviar comentarios
              </span>

              <span className="typography--body-sm text-muted">
                Reporta problemas o sugiere mejoras.
              </span>
            </span>

            <IconChevronRight
              size={18}
              strokeWidth={1.75}
              className="shrink-0 text-muted"
              aria-hidden="true"
            />
          </Button>
        </Card.Content>
      </Card>

      <FeedbackDialog isOpen={isOpen} onOpenChange={setIsOpen} />
    </section>
  );
};
