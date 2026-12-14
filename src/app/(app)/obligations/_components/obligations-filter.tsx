'use client';

import { ListBox, Select } from '@heroui/react';
import type { Icon } from '@tabler/icons-react';

import { cn } from '@/lib/cn';

interface ObligationsFilterProps {
  label: string;
  value: string;
  icon: Icon;
  options: ReadonlyArray<{
    id: string;
    label: string;
  }>;
  onChange: (value: string) => void;
}

export const ObligationsFilter = ({
  label,
  value,
  icon: FilterIcon,
  options,
  onChange,
}: ObligationsFilterProps) => {
  const isDefault = value === options[0]?.id;

  const selectedLabel = options.find((option) => option.id === value)?.label;

  return (
    <Select
      aria-label={label}
      value={value}
      variant="secondary"
      className="w-fit max-w-full min-w-0"
      onChange={(nextValue) => {
        if (
          typeof nextValue === 'string' &&
          options.some((option) => option.id === nextValue)
        ) {
          onChange(nextValue);
        }
      }}
    >
      <Select.Trigger
        className={cn(
          'flex min-h-9 w-full items-center gap-1.5 rounded-lg border border-border bg-surface py-1.5 ps-2.5 pe-7',
          !isDefault && 'border-accent/30 bg-accent-soft',
        )}
      >
        <FilterIcon
          size={14}
          strokeWidth={1.75}
          className={cn(
            'hidden shrink-0 text-muted @min-[480px]:block',
            !isDefault && 'text-accent',
          )}
          aria-hidden="true"
        />

        <Select.Value
          className={cn(
            'typography--body-xs min-w-0 truncate font-medium text-foreground',
            !isDefault && 'text-accent',
          )}
        >
          {isDefault ? label : selectedLabel}
        </Select.Value>

        <Select.Indicator className="inset-e-2 size-3.5 text-muted" />
      </Select.Trigger>

      <Select.Popover className="min-w-36">
        <ListBox>
          {options.map((option) => (
            <ListBox.Item
              key={option.id}
              id={option.id}
              textValue={option.label}
            >
              {option.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
};
