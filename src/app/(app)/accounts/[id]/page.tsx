import { Badge, Button } from '@heroui/react';
import {
  IconArrowLeft,
  IconCalendar,
  IconCheck,
  IconPencil,
  IconRepeat,
  IconWallet,
} from '@tabler/icons-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import {
  AccountProgress,
  MiniDate,
} from '@/components/finance/obligation-card';
import { formatDateLong } from '@/lib/dates';
import { formatCOP, money } from '@/lib/money';
import { requireUser } from '@/modules/auth/session';
import {
  DeleteRecordSheet,
  PayAccountSheet,
  RescheduleSheet,
} from '@/modules/finance/payment-forms';
import { getAccountDetail } from '@/modules/finance/queries';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const detail = await getAccountDetail(id);
  return { title: detail?.account.title ?? 'Cuenta' };
}

function accountStateLabel(state: string) {
  if (state === 'paid') return { tone: 'success' as const, label: 'Pagada' };
  if (state === 'overdue') return { tone: 'danger' as const, label: 'Vencida' };
  if (state === 'rescheduled')
    return { tone: 'info' as const, label: 'Reprogramada' };
  return { tone: 'warning' as const, label: 'Pendiente' };
}

export default async function AccountDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();
  const { id } = await params;
  const detail = await getAccountDetail(id);
  if (!detail) notFound();

  const { account, payments, reschedules } = detail;
  const paid = money(account.initial_amount).minus(account.remaining_balance);
  const progress = paid.div(account.initial_amount).mul(100).toNumber();
  const state = accountStateLabel(account.state);
  const receivable = account.type === 'ACCOUNT_RECEIVABLE';
  const open =
    account.state !== 'paid' && money(account.remaining_balance).gt(0);
  const canEdit = payments.length === 0 && reschedules.length === 0 && open;

  return (
    <div className="pb-6">
      <div className="flex items-center justify-between pt-2">
        <Link
          href="/obligations?view=cuentas"
          className="inline-flex size-11 items-center justify-center rounded-full text-ink-soft hover:bg-surface-subtle"
          aria-label="Volver a cuentas"
        >
          <IconArrowLeft size={21} />
        </Link>
        <div className="flex items-center gap-1">
          {canEdit ? (
            <Button
              href={`/accounts/${account.id}/edit`}
              variant="ghost"
              size="sm"
            >
              <IconPencil size={16} /> Editar
            </Button>
          ) : null}
          {payments.length === 0 && open ? (
            <DeleteRecordSheet
              kind="account"
              id={account.id}
              name={account.title}
            />
          ) : null}
        </div>
      </div>

      <div className="mt-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-faint">
              {receivable ? 'Cuenta por cobrar' : 'Cuenta por pagar'} ·{' '}
              {account.category?.name ?? 'Sin categoría'}
            </p>
            <h1 className="mt-1 text-[26px] font-bold leading-tight tracking-[-0.02em]">
              {account.title}
            </h1>
            <p className="mt-1 text-sm text-ink-soft">
              {account.counterparty_name || 'Sin contraparte'}
            </p>
          </div>
          <Badge tone={state.tone} className="mt-1 shrink-0">
            {state.label}
          </Badge>
        </div>
      </div>

      <Card className="mt-4 border-0 bg-mint-soft shadow-none">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-ink-soft">
              {receivable ? 'Falta por cobrar' : 'Saldo pendiente'}
            </p>
            <p className="mt-1 text-[30px] font-semibold tracking-[-0.02em]">
              {formatCOP(account.remaining_balance)}
            </p>
          </div>
          <span className="flex size-11 items-center justify-center rounded-2xl bg-mint-soft text-brand-dark">
            <IconWallet size={22} />
          </span>
        </div>
        <div className="mt-4">
          <AccountProgress value={progress} />
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-ink-faint">
          <span>{formatCOP(paid)} registrado</span>
          <span>Total {formatCOP(account.initial_amount)}</span>
        </div>
      </Card>

      <div className="mt-4 grid grid-cols-2 gap-3 border-b border-line pb-4">
        <div>
          <p className="text-[11px] text-ink-soft">Vencimiento actual</p>
          <p className="mt-1 text-[14px] font-semibold">
            {formatDateLong(account.due_date)}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-ink-soft">Vencimiento original</p>
          <p className="mt-1 text-[14px] font-semibold">
            {formatDateLong(account.initial_due_date)}
          </p>
        </div>
      </div>

      {account.description ? (
        <Card className="mt-3 text-sm text-ink-soft">
          {account.description}
        </Card>
      ) : null}

      <a className="agenda-link" href="#historial">
        Ver historial de movimientos
      </a>
      {open ? (
        <div className="mt-4 space-y-2">
          <PayAccountSheet
            account={{
              id: account.id,
              title: account.title,
              remaining_balance: account.remaining_balance,
              type: account.type,
            }}
          />
          <RescheduleSheet
            account={{ id: account.id, due_date: account.due_date }}
          />
        </div>
      ) : (
        <Card className="mt-4 flex items-center gap-3 border-success/20 bg-success/5">
          <span className="flex size-10 items-center justify-center rounded-full bg-success/10 text-success">
            <IconCheck size={20} />
          </span>
          <div>
            <p className="font-semibold">
              {receivable ? 'Cobro completado' : 'Cuenta pagada'}
            </p>
            <p className="text-[13px] text-ink-soft">
              {account.paid_business_date
                ? `Registrada el ${formatDateLong(account.paid_business_date)}.`
                : 'No queda saldo pendiente.'}
            </p>
          </div>
        </Card>
      )}

      <section id="historial" tabIndex={-1} className="mt-6 scroll-mt-4">
        <SectionHeader
          title={receivable ? 'Historial de cobros' : 'Historial de pagos'}
          action={
            <span className="text-[12px] text-ink-soft">
              {payments.length} registros
            </span>
          }
        />
        <Card>
          {payments.length === 0 ? (
            <p className="text-sm text-ink-soft">
              Aún no hay movimientos registrados.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {payments.map((payment) => (
                <li
                  key={payment.id}
                  id={`movimiento-${payment.id}`}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="text-[14px] font-medium">
                      {receivable ? 'Cobro registrado' : 'Pago registrado'}
                    </p>
                    <p className="text-[11px] text-ink-soft">
                      Movimiento del {formatDateLong(payment.business_date)}
                    </p>
                  </div>
                  <p
                    className={`text-[14px] font-semibold ${receivable ? 'text-income' : ''}`}
                  >
                    {formatCOP(payment.amount)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      {reschedules.length > 0 ? (
        <section className="mt-6">
          <SectionHeader title="Reprogramaciones" />
          <Card>
            <ul className="divide-y divide-line">
              {reschedules.map((record) => (
                <li key={record.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-2 text-[13px] font-medium">
                    <IconRepeat size={15} className="text-ink-faint" />
                    {formatDateLong(record.previous_due_date)} →{' '}
                    {formatDateLong(record.new_due_date)}
                  </div>
                  {record.reason ? (
                    <p className="mt-1 text-[12px] text-ink-soft">
                      {record.reason}
                    </p>
                  ) : null}
                  <div className="mt-1 flex items-center gap-2 text-[11px] text-ink-faint">
                    <MiniDate date={record.created_at.slice(0, 10)} />
                    <span>Estado anterior: {record.previous_state}</span>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      ) : null}

      <div className="mt-6 flex items-center justify-center gap-2 text-[11px] text-ink-faint">
        <IconCalendar size={14} /> Los pagos son inmutables y conservan su fecha
        de movimiento.
      </div>
    </div>
  );
}
