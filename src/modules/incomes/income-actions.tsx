"use client";

import { IconCheck, IconPencil, IconTrash } from "@tabler/icons-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { FormError, FormSuccess } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import type { ActionState } from "@/lib/action-state";
import { formatDateLong } from "@/lib/dates";
import {
  deleteIncomeAction,
  endIncomeRecurrenceAction,
  receiveIncomeAction,
} from "@/modules/finance/actions";

export function IncomeActions({
  income,
  today,
  back,
}: {
  income: {
    id: string;
    title: string;
    state: string;
    scheduledDate: string;
    received: boolean;
    isSeriesRoot: boolean;
  };
  today: string;
  back: string;
}) {
  const router = useRouter();
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [confirmReceived, setConfirmReceived] = useState(false);
  const [pending, startTransition] = useTransition();
  const canReceive = !income.received && income.scheduledDate <= today;
  const endSeries = income.isSeriesRoot;
  const requiresConfirmation = income.received && !endSeries;

  const run = (action: () => Promise<ActionState>, leave = false) => {
    startTransition(async () => {
      const result = await action();
      setState(result);
      if (result.status === "success") {
        if (leave) router.replace(back);
        else router.refresh();
      }
    });
  };

  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
      <div className="flex flex-wrap items-center gap-1">
        <FormError message={state.status === "error" ? state.message : undefined} />
        <FormSuccess message={state.status === "success" ? state.message : undefined} />
        {canReceive ? (
          <Button
            size="sm"
            variant="secondary"
            disabled={pending}
            onClick={() => run(() => receiveIncomeAction(income.id))}
          >
            <IconCheck size={16} /> Marcar recibido
          </Button>
        ) : (
          <span className="text-[12px] text-ink-faint">
            {income.received ? "Ingreso recibido" : "Aún no llega la fecha"}
          </span>
        )}
      </div>
      <div className="flex items-center gap-1">
        <Link
          href={`/incomes/${income.id}/edit`}
          className="inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-[13px] font-medium text-ink-soft hover:bg-surface-subtle"
        >
          <IconPencil size={15} /> Editar ingreso
        </Link>
        <Sheet
          title={endSeries ? "Terminar recurrencia" : "Eliminar ingreso"}
          description={`${income.title}. Esta acción no se puede deshacer.`}
          trigger={
            <Button size="sm" variant="ghost" className="text-error hover:bg-danger/5">
              <IconTrash size={15} /> {endSeries ? "Terminar serie" : "Eliminar"}
            </Button>
          }
        >
          <div className="rounded-2xl bg-danger/5 p-4 text-sm text-error">
            <p className="font-semibold">{formatDateLong(income.scheduledDate)}</p>
            <p className="mt-1">
              {endSeries
                ? "Se quitarán las próximas ocurrencias pendientes. Los ingresos recibidos se conservan."
                : income.received
                  ? "Este ingreso ya fue recibido. Eliminarlo cambiará tus métricas reales."
                  : "Se eliminará de tus ingresos esperados."}
            </p>
          </div>
          {requiresConfirmation ? (
            <label className="mt-3 flex items-start gap-2 text-[13px] text-ink-soft">
              <input
                type="checkbox"
                className="mt-0.5 size-4 accent-[#00866A]"
                checked={confirmReceived}
                onChange={(event) => setConfirmReceived(event.target.checked)}
              />
              Entiendo que este ingreso ya fue recibido y quiero eliminarlo.
            </label>
          ) : null}
          <div className="mt-4 space-y-3">
            <FormError message={state.status === "error" ? state.message : undefined} />
            <FormSuccess message={state.status === "success" ? state.message : undefined} />
            <Button
              variant="danger"
              className="w-full"
              disabled={pending || (requiresConfirmation && !confirmReceived)}
              onClick={() =>
                run(
                  () =>
                    endSeries
                      ? endIncomeRecurrenceAction(income.id)
                      : deleteIncomeAction(income.id, confirmReceived),
                  !endSeries,
                )
              }
            >
              {pending ? "Guardando…" : endSeries ? "Sí, terminar serie" : "Sí, eliminar ingreso"}
            </Button>
          </div>
        </Sheet>
      </div>
    </div>
  );
}
