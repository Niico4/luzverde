import {
  IconArrowLeft,
  IconCalendar,
  IconCheck,
  IconClock,
  IconCreditCard,
  IconPencil,
} from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/ui/button";
import { Badge, Card, Progress, SectionHeader } from "@/components/ui/card";
import { formatDateLong } from "@/lib/dates";
import { formatCOP, formatCOPDecimal, money, percent, sumMoney } from "@/lib/money";
import { requireUser } from "@/modules/auth/session";
import {
  DeleteRecordSheet,
  PayInstallmentSheet,
  SettleCreditSheet,
} from "@/modules/finance/payment-forms";
import { getCreditDetail } from "@/modules/finance/queries";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const detail = await getCreditDetail(id);
  return { title: detail?.credit.title ?? "Crédito" };
}

function installmentBadge(state: string) {
  if (state === "paid") return { tone: "success" as const, label: "Pagada" };
  if (state === "paid_late") return { tone: "warning" as const, label: "Pagada con atraso" };
  if (state === "overdue") return { tone: "danger" as const, label: "Vencida" };
  if (state === "cancelled") return { tone: "neutral" as const, label: "Cancelada" };
  if (state === "settled") return { tone: "neutral" as const, label: "Liquidada" };
  return { tone: "warning" as const, label: "Pendiente" };
}

export default async function CreditDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const detail = await getCreditDetail(id);
  if (!detail) notFound();

  const { credit, installments, payments, settlementQuote: quote } = detail;
  const pending = installments.filter(
    (installment) => installment.state === "pending" || installment.state === "overdue",
  );
  const paidInstallments = installments.filter(
    (installment) => installment.state === "paid" || installment.state === "paid_late",
  );
  const outstanding = sumMoney(pending, (installment) => installment.total_amount);
  const paidAmount = sumMoney(paidInstallments, (installment) => installment.total_amount);
  const totalPlan = sumMoney(installments, (installment) => installment.total_amount);
  const next = pending[0];
  const progress =
    installments.length > 0 ? (paidInstallments.length / installments.length) * 100 : 0;
  const closed = credit.state !== "active";

  return (
    <div className="pb-6">
      <div className="flex items-center justify-between pt-2">
        <Link
          href="/obligations?view=creditos"
          className="inline-flex size-11 items-center justify-center rounded-full text-ink-soft hover:bg-surface-subtle"
          aria-label="Volver a créditos"
        >
          <IconArrowLeft size={21} />
        </Link>
        <div className="flex items-center gap-1">
          {!closed ? (
            <ButtonLink href={`/credits/${credit.id}/edit`} variant="ghost" size="sm">
              <IconPencil size={16} /> Editar
            </ButtonLink>
          ) : null}
          {!closed && paidInstallments.length === 0 ? (
            <DeleteRecordSheet kind="credit" id={credit.id} name={credit.title} />
          ) : null}
        </div>
      </div>

      <div className="mt-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-faint">
              Crédito · {credit.category?.name ?? "Sin categoría"}
            </p>
            <h1 className="mt-1 text-[26px] font-bold leading-tight tracking-[-0.02em]">
              {credit.title}
            </h1>
            <p className="mt-1 text-sm text-ink-soft">
              {credit.creditor_name || "Sin entidad"} · {credit.installment_count} cuotas
            </p>
          </div>
          <Badge tone={closed ? "success" : "brand"} className="mt-1 shrink-0">
            {credit.state === "liquidated"
              ? "Liquidado"
              : credit.state === "completed"
                ? "Completado"
                : "Activo"}
          </Badge>
        </div>
      </div>

      <Card className="mt-4 border-0 bg-mint-soft shadow-none">
        <p className="text-sm text-ink-soft">Total pendiente según el plan</p>
        <p className="mt-1 text-[30px] font-semibold tracking-[-0.02em]">
          {formatCOP(outstanding)}
        </p>
        <p className="mt-1 text-[12px] text-ink-soft">
          {pending.length === 0
            ? "No quedan cuotas pendientes."
            : `${pending.length} cuota${pending.length === 1 ? "" : "s"} pendiente${pending.length === 1 ? "" : "s"} de ${installments.length}.`}
        </p>
        <div className="mt-4">
          <Progress value={progress} />
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-ink-faint">
          <span>{paidInstallments.length} pagadas</span>
          <span>
            {formatCOP(paidAmount)} de {formatCOP(totalPlan)}
          </span>
        </div>
      </Card>

      <div className="mt-4 grid grid-cols-2 gap-3 border-b border-line pb-4">
        <div className="py-1">
          <p className="text-[11px] text-ink-soft">Cuota estimada</p>
          <p className="mt-1 text-[17px] font-semibold">
            {formatCOP(installments[0]?.total_amount ?? 0)}
          </p>
        </div>
        <div className="py-1">
          <p className="text-[11px] text-ink-soft">Tasa</p>
          <p className="mt-1 text-[17px] font-semibold">
            {percent(credit.interest_rate)} {credit.rate_type === "EA" ? "EA" : "mensual"}
          </p>
        </div>
        <div className="py-1">
          <p className="text-[11px] text-ink-soft">Capital inicial</p>
          <p className="mt-1 text-[17px] font-semibold">{formatCOP(credit.principal_amount)}</p>
        </div>
        <div className="py-1">
          <p className="text-[11px] text-ink-soft">Primer vencimiento</p>
          <p className="mt-1 text-[14px] font-semibold">{formatDateLong(credit.first_due_date)}</p>
        </div>
      </div>

      {credit.description ? (
        <Card className="mt-3 text-sm text-ink-soft">{credit.description}</Card>
      ) : null}

      {next ? (
        <Card className="mt-4 border-l-4 border-l-brand shadow-none">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-[12px] font-medium text-brand-dark">
                <IconClock size={15} /> Próxima cuota
              </div>
              <p className="mt-1.5 text-lg font-semibold">
                Cuota {next.installment_number} de {credit.installment_count}
              </p>
              <p className="text-sm text-ink-soft">{formatDateLong(next.due_date)}</p>
            </div>
            {next.state === "overdue" ? (
              <Badge tone="danger">Vencida</Badge>
            ) : (
              <Badge tone="info">Pendiente</Badge>
            )}
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] text-ink-soft">Valor de la cuota</p>
              <p className="text-[18px] font-semibold">{formatCOPDecimal(next.total_amount)}</p>
            </div>
            <PayInstallmentSheet
              key={next.id}
              installment={{
                id: next.id,
                installment_number: next.installment_number,
                installment_count: credit.installment_count,
                total_amount: next.total_amount,
                due_date: next.due_date,
                title: credit.title,
              }}
            />
          </div>
          {pending.length > 1 ? (
            <p className="mt-3 text-[12px] text-ink-soft">
              Después de esta cuota podrás registrar la siguiente. El pago es cronológico.
            </p>
          ) : null}
        </Card>
      ) : (
        <Card className="mt-4 flex items-center gap-3 border-success/20 bg-success/5">
          <span className="flex size-10 items-center justify-center rounded-full bg-success/10 text-success">
            <IconCheck size={20} />
          </span>
          <div>
            <p className="font-semibold text-ink">
              {credit.state === "liquidated" ? "Crédito liquidado" : "Crédito completado"}
            </p>
            <p className="text-[13px] text-ink-soft">
              {credit.settled_at
                ? `Liquidado por ${formatCOP(credit.settlement_total ?? 0)}.`
                : "Todas las cuotas están pagadas."}
            </p>
          </div>
        </Card>
      )}

      {!closed && money(quote.contractual_remaining).gt(0) ? (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-3xl border border-line bg-surface p-4">
          <div>
            <p className="text-sm font-medium">Liquidar todo el crédito</p>
            <p className="text-[12px] text-ink-soft">
              Registra un solo movimiento por el importe pagado al acreedor.
            </p>
          </div>
          <SettleCreditSheet
            title={credit.title}
            creditId={credit.id}
            quote={quote}
            installmentCount={pending.length}
          />
        </div>
      ) : null}

      <section className="mt-6">
        <SectionHeader title="Cuotas" />
        <div className="space-y-2">
          {installments.map((installment) => {
            const badge = installmentBadge(installment.state);
            const isNext = next?.id === installment.id;
            return (
              <div
                key={installment.id}
                className={`border-b py-3 ${
                  isNext ? "border-brand/30 bg-mint-soft px-2" : "border-line bg-surface"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-surface-subtle text-[12px] font-semibold text-ink-soft">
                    {String(installment.installment_number).padStart(2, "0")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-medium">
                      {formatCOPDecimal(installment.total_amount)}
                    </p>
                    <p className="flex items-center gap-1 text-[11px] text-ink-soft">
                      <IconCalendar size={12} /> {formatDateLong(installment.due_date)}
                      {installment.paid_business_date
                        ? ` · pagada el ${formatDateLong(installment.paid_business_date)}`
                        : ""}
                    </p>
                  </div>
                  <Badge tone={badge.tone}>{badge.label}</Badge>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-3 pl-12 text-[11px] text-ink-faint">
                  <span>Capital {formatCOP(installment.principal_amount)}</span>
                  <span>Interés {formatCOP(installment.interest_amount)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-6">
        <SectionHeader
          title="Historial de pagos"
          action={<span className="text-[12px] text-ink-soft">{payments.length} registros</span>}
        />
        <Card>
          {payments.length === 0 ? (
            <p className="text-sm text-ink-soft">Aún no hay pagos registrados.</p>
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
                      {payment.credit_id && !payment.installment_id
                        ? "Liquidación del crédito"
                        : "Pago de cuota"}
                    </p>
                    <p className="text-[11px] text-ink-soft">
                      Movimiento del {formatDateLong(payment.business_date)}
                    </p>
                  </div>
                  <p className="text-[14px] font-semibold">{formatCOP(payment.amount)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      <div className="mt-6 flex items-center justify-center gap-2 text-[11px] text-ink-faint">
        <IconCreditCard size={14} /> Los pagos son inmutables y no se pueden editar.
      </div>
    </div>
  );
}
