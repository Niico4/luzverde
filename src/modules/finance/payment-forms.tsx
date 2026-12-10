"use client";

import { IconAlertTriangle, IconArrowRight, IconCheck, IconRefresh } from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError, FormSuccess } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import type { ActionState } from "@/lib/action-state";
import { formatDateLong } from "@/lib/dates";
import {
  formatAmountInput,
  formatCOP,
  formatCOPDecimal,
  money,
  parseAmountInput,
} from "@/lib/money";
import { createRequestId } from "@/lib/use-action-form";
import {
  deleteAccountAction,
  deleteCreditAction,
  payAccountAction,
  payInstallmentAction,
  receiveIncomeAction,
  rescheduleAccountAction,
  settleCreditAction,
} from "@/modules/finance/actions";

function useSubmitAction(action: (input: unknown) => Promise<ActionState>) {
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const run = (input: unknown) => {
    startTransition(async () => {
      const result = await action(input);
      setState(result);
      if (result.status === "success") router.refresh();
    });
  };

  return { state, pending, run, reset: () => setState({ status: "idle" }) };
}

export function PayInstallmentSheet({
  installment,
}: {
  installment: {
    id: string;
    installment_number: number;
    installment_count: number;
    total_amount: string;
    due_date: string;
    title: string;
  };
}) {
  const [idempotencyKey] = useState(createRequestId);
  const { state, pending, run } = useSubmitAction(payInstallmentAction);

  return (
    <Sheet
      title="Registrar pago de cuota"
      description="El pago se guarda de inmediato y no se puede editar."
      trigger={
        <Button size="sm" className="shrink-0">
          Registrar pago
        </Button>
      }
    >
      <div className="rounded-3xl bg-surface-subtle p-4">
        <p className="text-sm text-ink-soft">{installment.title}</p>
        <p className="mt-1 text-sm font-medium text-ink">
          Cuota {installment.installment_number} de {installment.installment_count}
        </p>
        <p className="mt-4 text-[30px] font-semibold tracking-[-0.02em] text-ink">
          {formatCOP(installment.total_amount)}
        </p>
        <p className="mt-1 text-sm text-ink-soft">
          Vence el {formatDateLong(installment.due_date)} · se registrará con la fecha de hoy.
        </p>
      </div>
      <div className="mt-4 space-y-3">
        <FormError message={state.status === "error" ? state.message : undefined} />
        <FormSuccess message={state.status === "success" ? state.message : undefined} />
        <div className="flex items-start gap-2 text-[13px] text-ink-soft">
          <IconAlertTriangle size={17} className="mt-0.5 shrink-0 text-warning" />
          Confirma solo si ya pagaste esta cuota al acreedor. LuzVerde guarda el registro; no
          transfiere dinero.
        </div>
        <Button
          className="w-full"
          disabled={pending || state.status === "success"}
          onClick={() => run({ installmentId: installment.id, idempotencyKey })}
        >
          {pending
            ? "Registrando…"
            : state.status === "success"
              ? "Pago registrado"
              : "Confirmar pago"}
        </Button>
      </div>
    </Sheet>
  );
}

export function SettleCreditSheet({
  creditId,
  title,
  quote,
  installmentCount,
}: {
  creditId: string;
  title: string;
  quote: { principal_remaining: string; contractual_remaining: string };
  installmentCount: number;
}) {
  const [idempotencyKey] = useState(createRequestId);
  const [amount, setAmount] = useState("");
  const { state, pending, run } = useSubmitAction(settleCreditAction);

  return (
    <Sheet
      title="Liquidar crédito"
      description={`${title}: se registrará un único pago y se cerrará el crédito.`}
      trigger={
        <Button variant="outline" size="sm">
          Liquidar
        </Button>
      }
    >
      <div className="rounded-3xl bg-brand-dark p-4 text-white">
        <p className="text-sm">Capital pendiente: {formatCOPDecimal(quote.principal_remaining)}</p>
        <p className="text-sm">
          Total contractual: {formatCOPDecimal(quote.contractual_remaining)}
        </p>
        <p className="mt-1 text-sm text-white/70">{installmentCount} cuotas pendientes</p>
      </div>
      <div className="mt-4 space-y-3">
        <FormError message={state.status === "error" ? state.message : undefined} />
        <FormSuccess message={state.status === "success" ? state.message : undefined} />
        <p className="text-[13px] text-ink-soft">
          Registra el importe acordado con el acreedor. Las cuotas pendientes quedarán liquidadas y
          se conservará su calendario original.
        </p>
        <Field label="Importe efectivamente pagado" htmlFor="settlement-amount">
          <Input
            id="settlement-amount"
            inputMode="decimal"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </Field>
        <Button
          className="w-full"
          disabled={pending || state.status === "success"}
          onClick={() =>
            run({
              creditId,
              idempotencyKey,
              amount,
              principalRemaining: quote.principal_remaining,
              contractualRemaining: quote.contractual_remaining,
            })
          }
        >
          {pending
            ? "Liquidando…"
            : state.status === "success"
              ? "Crédito liquidado"
              : "Confirmar liquidación"}
        </Button>
      </div>
    </Sheet>
  );
}

export function PayAccountSheet({
  account,
}: {
  account: { id: string; title: string; remaining_balance: string; type: string };
}) {
  const [idempotencyKey, setIdempotencyKey] = useState(createRequestId);
  const [draft, setDraft] = useState<string | null>(null);
  const [submission, setSubmission] = useState<{ key: string; balance: string } | null>(null);
  const { state, pending, run, reset } = useSubmitAction(payAccountAction);
  const amount = draft ?? formatAmountInput(account.remaining_balance);
  // If reopened before the refresh arrives, wait for the updated balance.
  const waitingForBalance =
    state.status === "idle" && submission?.balance === account.remaining_balance;
  const canSubmit = !pending && state.status !== "success" && !waitingForBalance;
  const kind = account.type === "ACCOUNT_RECEIVABLE" ? "cobro" : "pago";
  const label = `Registrar ${kind}`;
  const inputRef = useRef<HTMLInputElement>(null);
  const fieldError = state.fieldErrors?.amount?.[0];
  useEffect(() => {
    if (state.fieldErrors?.amount) inputRef.current?.focus();
  }, [state]);
  const parsed = parseAmountInput(amount);
  const balance = money(account.remaining_balance);
  const validAmount = parsed !== null && money(parsed).gt(0) && money(parsed).lte(balance);

  return (
    <Sheet
      title={label}
      onOpenChange={(open) => {
        if (!open || state.status !== "success" || pending) return;
        setIdempotencyKey(createRequestId());
        setDraft(null);
        reset();
      }}
      description={`Registra el ${kind} que ya realizaste. Este movimiento no se puede editar.`}
      trigger={<Button className="w-full">{label}</Button>}
    >
      <div className="rounded-3xl bg-surface-subtle p-4">
        <p className="text-sm text-ink-soft">{account.title}</p>
        <p className="mt-1 text-sm font-medium text-ink">Saldo pendiente</p>
        <p className="mt-1 text-[26px] font-semibold tracking-[-0.02em]">
          {formatCOP(account.remaining_balance)}
        </p>
      </div>
      <form
        className="mt-4 space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!canSubmit) return;
          if (submission?.key !== idempotencyKey) {
            setSubmission({ key: idempotencyKey, balance: account.remaining_balance });
          }
          run({ accountId: account.id, amount, idempotencyKey });
        }}
      >
        <FormError message={state.status === "error" && !fieldError ? state.message : undefined} />
        <FormSuccess
          message={
            state.status === "success"
              ? `${kind === "cobro" ? "Cobro" : "Pago"} registrado correctamente.`
              : undefined
          }
        />
        {state.status === "success" && submission?.balance !== account.remaining_balance && (
          <p role="status" className="text-sm font-medium">
            Saldo confirmado: {formatCOP(account.remaining_balance)}
          </p>
        )}
        <Field
          label={`Monto del ${kind}`}
          htmlFor="payAmount"
          hint="Para un abono parcial, escribe el monto, por ejemplo 100,49."
          error={fieldError}
        >
          <Input
            id="payAmount"
            ref={inputRef}
            inputMode="decimal"
            value={amount}
            onChange={(event) => setDraft(event.target.value)}
            disabled={waitingForBalance}
            placeholder="0"
          />
        </Field>
        {validAmount && state.status !== "success" && !waitingForBalance && (
          <p className="text-sm text-ink-soft">
            {money(parsed).eq(balance)
              ? "Cubre todo el saldo pendiente."
              : "Se registrará un abono parcial."}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={!canSubmit}>
          {pending
            ? "Registrando…"
            : state.status === "success"
              ? `${kind === "cobro" ? "Cobro" : "Pago"} registrado`
              : waitingForBalance
                ? "Actualizando saldo…"
                : `Confirmar ${kind}`}
        </Button>
      </form>
    </Sheet>
  );
}

export function RescheduleSheet({ account }: { account: { id: string; due_date: string } }) {
  const [newDueDate, setNewDueDate] = useState("");
  const [reason, setReason] = useState("");
  const [requestId] = useState(createRequestId);
  const { state, pending, run } = useSubmitAction(rescheduleAccountAction);

  return (
    <Sheet
      title="Reprogramar cuenta"
      description="La fecha original se conserva en el historial de la cuenta."
      trigger={
        <Button variant="outline" size="sm">
          Reprogramar
        </Button>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          run({ accountId: account.id, newDueDate, reason, requestId });
        }}
      >
        <FormError message={state.status === "error" ? state.message : undefined} />
        <FormSuccess message={state.status === "success" ? state.message : undefined} />
        <div className="rounded-2xl bg-surface-subtle p-3 text-sm text-ink-soft">
          Fecha actual: <strong className="text-ink">{formatDateLong(account.due_date)}</strong>
        </div>
        <Field label="Nueva fecha de vencimiento" htmlFor="newDueDate">
          <Input
            id="newDueDate"
            type="date"
            required
            value={newDueDate}
            onChange={(event) => setNewDueDate(event.target.value)}
          />
        </Field>
        <Field label="Motivo" htmlFor="reason" optional>
          <Textarea
            id="reason"
            rows={2}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Ej. Acordé un nuevo plazo con la persona"
          />
        </Field>
        <Button type="submit" className="w-full" disabled={pending || state.status === "success"}>
          {pending
            ? "Guardando…"
            : state.status === "success"
              ? "Cuenta reprogramada"
              : "Reprogramar"}
        </Button>
      </form>
    </Sheet>
  );
}

export function DeleteRecordSheet({
  kind,
  id,
  name,
  label = "Eliminar",
}: {
  kind: "credit" | "account";
  id: string;
  name: string;
  label?: string;
}) {
  const { state, pending, run } = useSubmitAction(
    kind === "credit" ? () => deleteCreditAction(id) : () => deleteAccountAction(id),
  );

  return (
    <Sheet
      title={`Eliminar ${kind === "credit" ? "crédito" : "cuenta"}`}
      description="Esta acción no se puede deshacer."
      trigger={
        <Button variant="ghost" size="sm" className="text-error hover:bg-danger/5">
          {label}
        </Button>
      }
    >
      <div className="rounded-2xl bg-danger/5 p-4 text-sm text-error">
        <p className="font-semibold">{name}</p>
        <p className="mt-1">
          Solo puedes eliminar registros sin pagos. Si ya tiene historial financiero, se conserva.
        </p>
      </div>
      <div className="mt-4 space-y-3">
        <FormError message={state.status === "error" ? state.message : undefined} />
        <Button
          variant="danger"
          className="w-full"
          disabled={pending}
          onClick={() => run(undefined)}
        >
          {pending ? "Eliminando…" : "Sí, eliminar"}
        </Button>
      </div>
    </Sheet>
  );
}

export function ReceiveIncomeButton({ incomeId }: { incomeId: string }) {
  const { state, pending, run } = useSubmitAction((input) => receiveIncomeAction(String(input)));

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(incomeId)}>
        {pending ? "Guardando…" : "Marcar recibido"}
        <IconCheck size={16} />
      </Button>
      {state.status === "error" ? (
        <span className="max-w-40 text-right text-[11px] text-error">{state.message}</span>
      ) : null}
    </span>
  );
}

export function InlineActionButton({
  label,
  onAction,
  icon,
  tone = "ghost",
}: {
  label: string;
  onAction: () => Promise<ActionState>;
  icon?: React.ReactNode;
  tone?: "ghost" | "outline" | "danger";
}) {
  const { state, pending, run } = useSubmitAction(onAction);
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <Button
        size="sm"
        variant={tone}
        disabled={pending}
        onClick={() => run(undefined)}
        className={tone === "danger" ? "text-error hover:bg-danger/5" : undefined}
      >
        {icon}
        {pending ? "…" : label}
        {tone !== "danger" && !pending ? <IconArrowRight size={15} /> : null}
      </Button>
      {state.status === "error" ? (
        <span className="max-w-44 text-right text-[11px] text-error">{state.message}</span>
      ) : null}
    </span>
  );
}

export function RefreshButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => startTransition(() => router.refresh())}
      disabled={pending}
    >
      <IconRefresh size={16} />
      {pending ? "Actualizando…" : "Actualizar"}
    </Button>
  );
}
