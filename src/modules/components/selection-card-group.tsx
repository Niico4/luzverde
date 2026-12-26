import { FieldError, Radio, RadioGroup, Typography } from '@heroui/react';
import type { Icon as TablerIcon } from '@tabler/icons-react';

import { cn } from '@/lib/cn';

export interface SelectionCardOption<T extends string = string> {
  value: T;
  label: string;
  description: string;
  icon: TablerIcon;
}

interface SelectionCardGroupProps<T extends string> {
  title: string;
  description?: string;
  ariaLabel: string;
  name: string;
  value: T;
  options: readonly SelectionCardOption<T>[];
  onChange: (value: T) => void;
  onBlur?: () => void;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
  error?: string;
}

export const SelectionCardGroup = <T extends string>({
  title,
  description,
  ariaLabel,
  name,
  value,
  options,
  onChange,
  onBlur,
  disabled = false,
  required = false,
  invalid = false,
  error,
}: SelectionCardGroupProps<T>) => {
  return (
    <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <div className="space-y-1">
        <Typography type="h4" weight="semibold">
          {title}
          {required && (
            <>
              {' '}
              <span className="text-red-600" aria-hidden="true">
                *
              </span>
            </>
          )}
        </Typography>

        {description && (
          <Typography type="body-sm" color="muted">
            {description}
          </Typography>
        )}
      </div>

      <RadioGroup
        aria-label={ariaLabel}
        name={name}
        value={value}
        onChange={(nextValue) => onChange(nextValue as T)}
        onBlur={onBlur}
        isDisabled={disabled}
        isInvalid={invalid}
        isRequired={required}
        variant="secondary"
        validationBehavior="aria"
        className="w-full"
      >
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          {options.map((option) => {
            const Icon = option.icon;
            const selected = value === option.value;

            return (
              <Radio key={option.value} value={option.value} className="w-full">
                <Radio.Content
                  className={cn(
                    'flex w-full cursor-pointer flex-col items-start gap-3 rounded-xl border p-4',
                    'motion-safe:transition-colors',
                    'data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-focus',
                    selected
                      ? 'border-accent bg-accent/5'
                      : 'border-border hover:bg-surface-secondary',
                  )}
                >
                  <div className="flex w-full items-center justify-between gap-3">
                    <Icon
                      size={22}
                      strokeWidth={1.75}
                      className={cn(selected ? 'text-accent' : 'text-muted')}
                      aria-hidden="true"
                    />

                    <Radio.Control>
                      <Radio.Indicator />
                    </Radio.Control>
                  </div>

                  <span className="flex flex-col gap-1">
                    <span className="typography--body font-medium text-foreground">
                      {option.label}
                    </span>

                    <span className="typography--body-xs text-muted">
                      {option.description}
                    </span>
                  </span>
                </Radio.Content>
              </Radio>
            );
          })}
        </div>

        <FieldError>{error}</FieldError>
      </RadioGroup>
    </section>
  );
};
