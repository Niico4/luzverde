'use client';

import { Chip, Pagination, Table, Typography } from '@heroui/react';
import {
  type Icon,
  IconAlertCircle,
  IconCalendar,
  IconCalendarClock,
  IconCircleCheck,
  IconCircleX,
  IconClock,
  IconInfoCircle,
} from '@tabler/icons-react';
import { useState } from 'react';

import { IllustratedEmptyState } from '@/components/illustrated-empty-state';
import { cn } from '@/lib/cn';
import { formatDateCompact, formatDateLong } from '@/lib/dates';
import { formatCOPDecimal } from '@/lib/money';
import { obligationState } from '@/modules/finance/metrics';
import type { InstallmentRow } from '@/modules/finance/types';

const INSTALLMENTS_PER_PAGE = 6;

interface CreditInstallmentsProps {
  installments: readonly InstallmentRow[];
  installmentCount: number;
  showBreakdown: boolean;
  nextInstallmentId?: string;
  today: string;
}

interface InstallmentStatus {
  label: string;
  color: 'default' | 'success' | 'warning' | 'danger';
  icon: Icon;
  className?: string;
}

const getInstallmentStatus = (
  installment: InstallmentRow,
  today: string,
): InstallmentStatus => {
  switch (installment.state) {
    case 'paid':
      return {
        label: 'Pagada',
        color: 'success',
        icon: IconCircleCheck,
      };

    case 'paid_late':
      return {
        label: 'Pagada con atraso',
        color: 'warning',
        icon: IconCalendarClock,
        className: 'text-amber-600',
      };

    case 'cancelled':
      return {
        label: 'Cancelada',
        color: 'default',
        icon: IconCircleX,
      };

    default: {
      if (String(installment.state) === 'settled') {
        return {
          label: 'Liquidada',
          color: 'default',
          icon: IconCircleCheck,
        };
      }

      const dueState = obligationState(installment.due_date, today);

      if (dueState === 'overdue') {
        return {
          label: 'Vencida',
          color: 'danger',
          icon: IconAlertCircle,
          className: 'text-red-600',
        };
      }

      if (dueState === 'today') {
        return {
          label: 'Vence hoy',
          color: 'warning',
          icon: IconInfoCircle,
          className: 'text-amber-600',
        };
      }

      if (dueState === 'soon') {
        return {
          label: 'Vence pronto',
          color: 'warning',
          icon: IconInfoCircle,
          className: 'text-amber-600',
        };
      }

      return {
        label: 'Pendiente',
        color: 'default',
        icon: IconClock,
      };
    }
  }
};

interface InstallmentStatusChipProps {
  installment: InstallmentRow;
  today: string;
}

const InstallmentStatusChip = ({
  installment,
  today,
}: InstallmentStatusChipProps) => {
  const {
    label,
    color,
    icon: StatusIcon,
    className,
  } = getInstallmentStatus(installment, today);

  return (
    <Chip
      color={color}
      variant="soft"
      size="sm"
      className={cn('min-h-6 max-w-full shrink-0 gap-1 px-2', className)}
    >
      <StatusIcon
        size={13}
        strokeWidth={1.75}
        className="shrink-0"
        aria-hidden="true"
      />

      <Chip.Label className={cn('font-medium whitespace-normal', className)}>
        {label}
      </Chip.Label>
    </Chip>
  );
};

interface InstallmentCardProps {
  installment: InstallmentRow;
  installmentCount: number;
  isNext: boolean;
  today: string;
}

const InstallmentCard = ({
  installment,
  installmentCount,
  isNext,
  today,
}: InstallmentCardProps) => {
  return (
    <li
      className={cn(
        'flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-surface p-3',
        isNext && 'border-accent/30',
      )}
    >
      <header className="flex min-w-0 flex-wrap items-start gap-2.5">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-background">
          <span className="typography--body-sm font-semibold text-muted tabular-nums">
            {String(installment.installment_number).padStart(2, '0')}
          </span>
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="typography--body-sm font-semibold text-foreground tabular-nums">
            Cuota {installment.installment_number} de {installmentCount}
          </h3>

          <p className="typography--body-xs text-muted tabular-nums">
            <time dateTime={installment.due_date}>
              {formatDateLong(installment.due_date)}
            </time>
          </p>
        </div>

        <InstallmentStatusChip installment={installment} today={today} />
      </header>

      {installment.principal_amount !== null &&
        installment.interest_amount !== null && (
          <dl className="grid min-w-0 grid-cols-2 gap-3 border-t border-border pt-3">
            <div className="min-w-0 space-y-1">
              <dt className="typography--body-xs text-muted">Capital</dt>

              <dd className="typography--body-sm font-medium wrap-anywhere text-foreground tabular-nums">
                {formatCOPDecimal(installment.principal_amount)}
              </dd>
            </div>

            <div className="min-w-0 space-y-1">
              <dt className="typography--body-xs text-muted">Interés</dt>

              <dd className="typography--body-sm font-medium wrap-anywhere text-foreground tabular-nums">
                {formatCOPDecimal(installment.interest_amount)}
              </dd>
            </div>
          </dl>
        )}

      {installment.paid_business_date && (
        <p className="typography--body-xs flex items-center gap-1.5 text-muted tabular-nums">
          <IconCircleCheck
            size={14}
            strokeWidth={1.75}
            className="shrink-0"
            aria-hidden="true"
          />

          <span>
            Pagada el{' '}
            <time dateTime={installment.paid_business_date}>
              {formatDateCompact(installment.paid_business_date)}
            </time>
          </span>
        </p>
      )}

      <footer className="flex min-w-0 items-end justify-between gap-3 border-t border-border pt-3">
        <div className="min-w-0">
          {isNext && (
            <span className="typography--body-xs font-medium text-accent">
              Próxima cuota
            </span>
          )}
        </div>

        <div className="min-w-0 space-y-1 text-right">
          <p className="typography--body-xs text-muted">Total</p>

          <p className="typography--body font-semibold wrap-anywhere text-foreground tabular-nums">
            {formatCOPDecimal(installment.total_amount)}
          </p>
        </div>
      </footer>
    </li>
  );
};

export const CreditInstallments = ({
  installments,
  installmentCount,
  showBreakdown,
  nextInstallmentId,
  today,
}: CreditInstallmentsProps) => {
  const [selectedPage, setSelectedPage] = useState<number | null>(null);

  const totalPages = Math.max(
    1,
    Math.ceil(installments.length / INSTALLMENTS_PER_PAGE),
  );

  const nextInstallmentIndex = installments.findIndex(
    (installment) => installment.id === nextInstallmentId,
  );

  const initialPage =
    nextInstallmentIndex >= 0
      ? Math.floor(nextInstallmentIndex / INSTALLMENTS_PER_PAGE) + 1
      : 1;

  const currentPage = Math.min(selectedPage ?? initialPage, totalPages);

  const startIndex = (currentPage - 1) * INSTALLMENTS_PER_PAGE;

  const endIndex = Math.min(
    startIndex + INSTALLMENTS_PER_PAGE,
    installments.length,
  );

  const visibleInstallments = installments.slice(startIndex, endIndex);

  return (
    <section
      aria-labelledby="credit-installments-heading"
      className="@container flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-surface p-3 @min-[640px]:p-5"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <Typography id="credit-installments-heading" type="h2">
          Plan de cuotas
        </Typography>

        <span className="typography--body-xs text-muted tabular-nums">
          {installments.length} {installments.length === 1 ? 'cuota' : 'cuotas'}
        </span>
      </header>

      {installments.length === 0 ? (
        <IllustratedEmptyState
          icon={IconCalendar}
          title="Sin cuotas registradas"
          description="El plan de cuotas de este crédito aparecerá aquí."
          className="py-8"
        />
      ) : (
        <>
          {/* Mobile and narrow containers */}
          <ul className="grid min-w-0 gap-2 @min-[560px]:grid-cols-2 @min-[800px]:hidden">
            {visibleInstallments.map((installment) => (
              <InstallmentCard
                key={installment.id}
                installment={installment}
                installmentCount={installmentCount}
                isNext={installment.id === nextInstallmentId}
                today={today}
              />
            ))}
          </ul>

          {/* Desktop */}
          <div className="hidden min-w-0 @min-[800px]:block">
            <Table variant="secondary" className="min-w-0">
              <Table.ScrollContainer>
                <Table.Content
                  aria-label="Plan de cuotas del crédito"
                  className="w-full tabular-nums"
                >
                  <Table.Header>
                    <Table.Column id="number" isRowHeader>
                      Cuota
                    </Table.Column>

                    <Table.Column id="date">Vencimiento</Table.Column>

                    {showBreakdown && (
                      <Table.Column id="principal" className="text-right">
                        Capital
                      </Table.Column>
                    )}

                    {showBreakdown && (
                      <Table.Column id="interest" className="text-right">
                        Interés
                      </Table.Column>
                    )}

                    <Table.Column id="total" className="text-right">
                      Total
                    </Table.Column>

                    <Table.Column id="status">Estado</Table.Column>
                  </Table.Header>

                  <Table.Body>
                    {visibleInstallments.map((installment) => {
                      const isNext = installment.id === nextInstallmentId;

                      return (
                        <Table.Row
                          key={installment.id}
                          id={installment.id}
                          className={cn(isNext && 'bg-accent-soft')}
                        >
                          <Table.Cell>
                            <div className="flex min-h-10 flex-col items-start justify-center gap-1">
                              <span className="typography--body-sm font-semibold text-foreground">
                                {String(
                                  installment.installment_number,
                                ).padStart(2, '0')}
                              </span>

                              {isNext && (
                                <span className="typography--body-xs font-medium text-accent">
                                  Próxima
                                </span>
                              )}
                            </div>
                          </Table.Cell>

                          <Table.Cell>
                            <div className="flex min-h-10 flex-col justify-center gap-1">
                              <time
                                dateTime={installment.due_date}
                                className="typography--body-sm text-foreground"
                              >
                                {formatDateCompact(installment.due_date)}
                              </time>

                              {installment.paid_business_date && (
                                <p className="typography--body-xs text-muted">
                                  Pagada el{' '}
                                  <time
                                    dateTime={installment.paid_business_date}
                                  >
                                    {formatDateCompact(
                                      installment.paid_business_date,
                                    )}
                                  </time>
                                </p>
                              )}
                            </div>
                          </Table.Cell>

                          {showBreakdown && (
                            <Table.Cell className="typography--body-sm text-right whitespace-nowrap text-foreground">
                              {installment.principal_amount === null
                                ? '—'
                                : formatCOPDecimal(
                                    installment.principal_amount,
                                  )}
                            </Table.Cell>
                          )}

                          {showBreakdown && (
                            <Table.Cell className="typography--body-sm text-right whitespace-nowrap text-foreground">
                              {installment.interest_amount === null
                                ? '—'
                                : formatCOPDecimal(installment.interest_amount)}
                            </Table.Cell>
                          )}

                          <Table.Cell className="typography--body-sm text-right font-semibold whitespace-nowrap text-foreground">
                            {formatCOPDecimal(installment.total_amount)}
                          </Table.Cell>

                          <Table.Cell>
                            <InstallmentStatusChip
                              installment={installment}
                              today={today}
                            />
                          </Table.Cell>
                        </Table.Row>
                      );
                    })}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
          </div>
        </>
      )}

      {totalPages > 1 && (
        <footer className="border-t border-border pt-4">
          <Pagination
            size="sm"
            aria-label="Paginación del plan de cuotas"
            className="flex w-full flex-wrap items-center justify-between gap-2"
          >
            <Pagination.Summary className="typography--body-xs text-muted tabular-nums">
              <span aria-live="polite">
                {startIndex + 1}–{endIndex} de {installments.length}
              </span>
            </Pagination.Summary>

            <Pagination.Content>
              <Pagination.Item>
                <Pagination.Previous
                  aria-label="Página anterior"
                  isDisabled={currentPage === 1}
                  onPress={() => setSelectedPage(currentPage - 1)}
                >
                  <Pagination.PreviousIcon />
                </Pagination.Previous>
              </Pagination.Item>

              <Pagination.Item>
                <span className="typography--body-sm px-2 font-medium text-foreground tabular-nums">
                  {currentPage} / {totalPages}
                </span>
              </Pagination.Item>

              <Pagination.Item>
                <Pagination.Next
                  aria-label="Página siguiente"
                  isDisabled={currentPage === totalPages}
                  onPress={() => setSelectedPage(currentPage + 1)}
                >
                  <Pagination.NextIcon />
                </Pagination.Next>
              </Pagination.Item>
            </Pagination.Content>
          </Pagination>
        </footer>
      )}
    </section>
  );
};
