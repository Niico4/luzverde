import { Label } from '@heroui/react';
import type { ReactNode } from 'react';

import { FieldHelp } from '@/components/field-help';

interface FormFieldLabelProps {
  children: ReactNode;
  required?: boolean;
  help?: {
    ariaLabel: string;
    content: ReactNode;
  };
}

export const FormFieldLabel = ({
  children,
  required = false,
  help,
}: FormFieldLabelProps) => (
  <div className="flex min-w-0 items-center gap-1.5">
    <Label>
      {children}
      {required && (
        <>
          <span aria-hidden="true" className="ml-0.5 text-red-600">
            *
          </span>
          <span className="sr-only"> (obligatorio)</span>
        </>
      )}
    </Label>

    {help && <FieldHelp ariaLabel={help.ariaLabel}>{help.content}</FieldHelp>}
  </div>
);
