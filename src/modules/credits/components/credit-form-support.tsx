'use client';

import { Button, Calendar, Tooltip } from '@heroui/react';
import { IconInfoCircle } from '@tabler/icons-react';
import type { ReactNode } from 'react';

interface FieldHelpProps {
  ariaLabel: string;
  children: ReactNode;
}

export const FieldHelp = ({ ariaLabel, children }: FieldHelpProps) => (
  <Tooltip delay={250}>
    <Tooltip.Trigger>
      <Button
        slot={null}
        type="button"
        variant="ghost"
        size="sm"
        isIconOnly
        aria-label={ariaLabel}
        className="size-6 shrink-0 rounded-full p-0 text-muted"
      >
        <IconInfoCircle size={15} strokeWidth={1.75} aria-hidden="true" />
      </Button>
    </Tooltip.Trigger>

    <Tooltip.Content placement="top" showArrow className="max-w-64">
      <Tooltip.Arrow />

      <p className="typography--body-xs">{children}</p>
    </Tooltip.Content>
  </Tooltip>
);

export const CreditCalendar = ({ label }: { label: string }) => (
  <Calendar aria-label={label} firstDayOfWeek="mon">
    <Calendar.Header>
      <Calendar.YearPickerTrigger>
        <Calendar.YearPickerTriggerHeading />
        <Calendar.YearPickerTriggerIndicator />
      </Calendar.YearPickerTrigger>

      <Calendar.NavButton slot="previous" />
      <Calendar.NavButton slot="next" />
    </Calendar.Header>

    <Calendar.Grid>
      <Calendar.GridHeader>
        {(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}
      </Calendar.GridHeader>

      <Calendar.GridBody>
        {(date) => <Calendar.Cell date={date} />}
      </Calendar.GridBody>
    </Calendar.Grid>

    <Calendar.YearPickerGrid>
      <Calendar.YearPickerGridBody>
        {({ year }) => <Calendar.YearPickerCell year={year} />}
      </Calendar.YearPickerGridBody>
    </Calendar.YearPickerGrid>
  </Calendar>
);
