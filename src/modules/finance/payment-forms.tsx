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
  money,
  parseAmountInput,
} from "@/lib/money";
import { createRequestId } from "@/lib/use-action-form";
import {
  payAccountAction,
  receiveIncomeAction,
  rescheduleAccountAction,
} from "@/modules/finance/actions";
import { payInstallmentAction } from "../credits/actions";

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
