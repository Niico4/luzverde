'use client';

import { Button, Popover } from '@heroui/react';
import { IconInfoCircle } from '@tabler/icons-react';
import type { ReactNode } from 'react';

interface FieldHelpProps {
  ariaLabel: string;
  children: ReactNode;
}

export const FieldHelp = ({ ariaLabel, children }: FieldHelpProps) => (
  <Popover>
    <Button
      slot={null}
      type="button"
      variant="ghost"
      size="sm"
      isIconOnly
      aria-label={ariaLabel}
      className="relative size-7 shrink-0 rounded-full p-0 text-muted after:absolute after:-inset-2 after:rounded-full after:content-[''] hover:text-foreground"
    >
      <IconInfoCircle size={17} strokeWidth={1.75} aria-hidden="true" />
    </Button>

    <Popover.Content
      placement="top"
      offset={8}
      className="w-max max-w-[min(18rem,calc(100vw-2rem))]"
    >
      <Popover.Arrow />

      <Popover.Dialog aria-label={ariaLabel} className="p-3.5">
        <div className="typography--body-sm text-foreground">{children}</div>
      </Popover.Dialog>
    </Popover.Content>
  </Popover>
);
