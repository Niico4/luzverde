'use client';

import { Chip, FieldError, Radio, RadioGroup, Typography } from '@heroui/react';
import { IconCalculator, IconListCheck, IconLock } from '@tabler/icons-react';

import { cn } from '@/lib/cn';

const modes = [
  {
    value: 'KNOWN',
    label: 'Cuotas conocidas',
    description: 'Ya sé cuánto debo pagar cada mes.',
    icon: IconListCheck,
  },
  {
    value: 'CALCULATED',
    label: 'Cuotas calculadas',
    description: 'Conozco el capital y la tasa de interés fija.',
    icon: IconCalculator,
  },
] as const;

export type CreditMode = (typeof modes)[number]['value'];

interface CreditModeSelectorProps {
  name: string;
  value: CreditMode;
  onChange: (value: CreditMode) => void;
  onBlur: () => void;
  editing?: boolean;
  disabled?: boolean;
  error?: string;
}

export const CreditModeSelector = ({
  name,
  value,
  onChange,
  onBlur,
  editing,
  disabled,
  error,
}: CreditModeSelectorProps) => {
  const selectedMode = value === 'KNOWN' ? modes[0] : modes[1];
  const SelectedIcon = selectedMode.icon;

  return (
    <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <header className="space-y-1">
        <Typography type="h2">Modalidad del crédito</Typography>

        <Typography type="body-sm" color="muted">
          {editing
            ? 'La modalidad se conserva al editar el crédito.'
            : 'Actualmente puedes registrar créditos de cuotas mensuales fijas.'}
        </Typography>
      </header>

      {editing ? (
        <div className="flex flex-wrap items-center gap-2">
          <Chip color="accent" variant="soft">
            <SelectedIcon size={15} aria-hidden="true" />
            <Chip.Label>{selectedMode.label}</Chip.Label>
          </Chip>

          <span className="typography--body-xs flex items-center gap-1.5 text-muted">
            <IconLock size={14} aria-hidden="true" />
            No modificable
          </span>
        </div>
      ) : (
        <RadioGroup
          name={name}
          aria-label="Modalidad del crédito"
          value={value}
          onChange={(next) => {
            if (next === 'KNOWN' || next === 'CALCULATED') {
              onChange(next);
            }
          }}
          onBlur={onBlur}
          isDisabled={disabled}
          isInvalid={Boolean(error)}
          validationBehavior="aria"
          className="gap-2"
        >
          {modes.map((mode) => {
            const selected = value === mode.value;
            const ModeIcon = mode.icon;

            return (
              <Radio
                key={mode.value}
                value={mode.value}
                className={cn(
                  'w-full rounded-xl border motion-safe:transition-colors',
                  selected
                    ? 'border-accent bg-accent-soft'
                    : 'border-border hover:border-accent/40',
                )}
              >
                <Radio.Content className="flex w-full cursor-pointer items-center gap-3 p-3">
                  <span
                    className={cn(
                      'flex size-10 shrink-0 items-center justify-center rounded-xl bg-background text-muted',
                      selected && 'bg-surface text-accent',
                    )}
                  >
                    <ModeIcon size={21} strokeWidth={1.75} aria-hidden="true" />
                  </span>

                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="typography--body-sm block font-semibold text-foreground">
                      {mode.label}
                    </span>

                    <span className="typography--body-xs block text-muted">
                      {mode.description}
                    </span>
                  </span>

                  <Radio.Control className="shrink-0">
                    <Radio.Indicator />
                  </Radio.Control>
                </Radio.Content>
              </Radio>
            );
          })}

          <FieldError>{error}</FieldError>
        </RadioGroup>
      )}
    </section>
  );
};
