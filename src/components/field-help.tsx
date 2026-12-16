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
      className="relative size-6 shrink-0 rounded-full p-0 text-muted after:absolute after:-inset-2.5 after:rounded-full after:content-['']"
    >
      <IconInfoCircle size={15} strokeWidth={1.75} aria-hidden="true" />
    </Button>

    <Popover.Content placement="top" offset={8} className="max-w-64">
      <Popover.Arrow />

      <Popover.Dialog aria-label={ariaLabel} className="p-3">
        <p className="typography--body-xs">{children}</p>
      </Popover.Dialog>
    </Popover.Content>
  </Popover>
);
