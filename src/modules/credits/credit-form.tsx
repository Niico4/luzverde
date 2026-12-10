"use client";

import { IconCalculator, IconInfoCircle } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import { Field, FormError } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { addMonthsCalendar, formatDateLong, todayInBogota } from "@/lib/dates";
import { formatCOP } from "@/lib/money";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { createRequestId, useActionForm } from "@/lib/use-action-form";
import { createCreditAction, updateCreditAction } from "@/modules/finance/actions";
import { creditSchema, creditTermsSchema } from "@/modules/finance/schema";
import type { CategoryRow, CreditWithCategory } from "@/modules/finance/types";

export function CreditForm({
  categories,
  credit,
}: {
  categories: CategoryRow[];
  credit?: CreditWithCategory;
}) {
  const today = todayInBogota();
  const requestIdRef = useRef<string | null>(null);
  const editing = Boolean(credit);

  const { form, state, submit, pending } = useActionForm(
    creditSchema,
    async (values) => {
      requestIdRef.current ??= createRequestId();
      if (editing && credit) {
        return updateCreditAction({ ...values, id: credit.id, requestId: requestIdRef.current });
      }
      return createCreditAction({ ...values, requestId: requestIdRef.current });
    },
    {
      title: credit?.title ?? "",
      creditorName: credit?.creditor_name ?? "",
      description: credit?.description ?? "",
      categoryId: credit?.category_id ?? "",
      principal: credit ? String(credit.principal_amount) : "",
      interestRate: credit ? String(credit.interest_rate) : "",
      rateType: credit?.rate_type ?? "EA",
      installmentCount: String(credit?.installment_count ?? 12),
      startDate: credit?.start_date ?? today,
      firstDueDate: credit?.first_due_date ?? addMonthsCalendar(today, 1),
      historicalPaidInstallments: "0",
      historicalPaidOn: "",
    },
  );

  const {
    register,
    watch,
    formState: { errors },
  } = form;

  const principalValue = String(watch("principal") ?? "");
  const rateValue = String(watch("interestRate") ?? "");
  const rateType = watch("rateType") ?? "EA";
  const countValue = String(watch("installmentCount") ?? "");
  const firstDueDate = String(watch("firstDueDate") ?? "");
  const historical = Number(watch("historicalPaidInstallments") ?? 0);

  const previewKey = JSON.stringify([
    principalValue,
    rateValue,
    rateType,
    countValue,
    firstDueDate,
  ]);
  const [plan, setPlan] = useState<{
    key: string;
    installmentAmount: string;
    total: string;
    interest: string;
  } | null>(null);
  const preview = plan?.key === previewKey ? plan : null;
  useEffect(() => {
    const terms = creditTermsSchema.safeParse({
      principal: principalValue,
      interestRate: rateValue,
      rateType,
      installmentCount: countValue,
      firstDueDate,
    });
    if (!terms.success) return;
    const abort = new AbortController();
    const timer = window.setTimeout(async () => {
      const { data: rows } = await createSupabaseBrowserClient()
        .rpc("preview_credit_plan", {
          p_principal: terms.data.principal,
          p_rate_percent: terms.data.interestRate,
          p_rate_type: terms.data.rateType,
          p_installments: terms.data.installmentCount,
          p_first_due_date: terms.data.firstDueDate,
        })
        .abortSignal(abort.signal)
        .single();
      if (!rows || abort.signal.aborted) return;
      setPlan({
        key: previewKey,
        installmentAmount: rows.installment_amount,
        total: rows.total,
        interest: rows.interest,
      });
    }, 250);
    return () => {
      window.clearTimeout(timer);
      abort.abort();
    };
  }, [previewKey, principalValue, rateValue, rateType, countValue, firstDueDate]);

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <FormError message={state.status === "error" ? state.message : undefined} />

      <div className="form-section">
        <h2 className="text-[15px] font-semibold text-ink">Datos del crédito</h2>
        <Field label="Nombre" htmlFor="title" error={errors.title?.message}>
          <Input id="title" placeholder="Ej. Crédito de la moto" {...register("title")} />
        </Field>
        <Field
          label="Entidad o acreedor"
          htmlFor="creditorName"
          optional
          error={errors.creditorName?.message}
        >
          <Input id="creditorName" placeholder="Ej. Bancolombia" {...register("creditorName")} />
        </Field>
        <Field label="Categoría" htmlFor="categoryId" error={errors.categoryId?.message}>
          <Select id="categoryId" {...register("categoryId")}>
            <option value="">Sin categoría</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Descripción"
          htmlFor="description"
          optional
          error={errors.description?.message}
        >
          <Textarea id="description" rows={2} {...register("description")} />
        </Field>
      </div>

      <div className="form-section">
        <h2 className="text-[15px] font-semibold text-ink">Monto y condiciones</h2>
        <Field
          label="Monto del crédito"
          htmlFor="principal"
          hint="Escribe el valor en pesos sin separar los miles, por ejemplo 1500000,50."
          error={errors.principal?.message}
        >
          <Input
            id="principal"
            inputMode="decimal"
            placeholder="1500000"
            {...register("principal")}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Tasa de interés"
            htmlFor="interestRate"
            hint="Porcentaje, hasta 6 decimales."
            error={errors.interestRate?.message}
          >
            <Input
              id="interestRate"
              inputMode="decimal"
              placeholder="24"
              {...register("interestRate")}
            />
          </Field>
          <Field
            label="Tipo de tasa"
            htmlFor="rateType"
            hint="Usa el tipo que figura en tu contrato: anual o mensual."
          >
            <Select id="rateType" {...register("rateType")}>
              <option value="EA">Efectiva anual (EA)</option>
              <option value="PERIODIC">Periódica mensual</option>
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Número de cuotas"
            htmlFor="installmentCount"
            error={errors.installmentCount?.message}
          >
            <Input
              id="installmentCount"
              inputMode="numeric"
              placeholder="12"
              {...register("installmentCount")}
            />
          </Field>
          <Field label="Fecha de inicio" htmlFor="startDate" error={errors.startDate?.message}>
            <Input id="startDate" type="date" {...register("startDate")} />
          </Field>
        </div>
        <Field
          label="Primer vencimiento"
          htmlFor="firstDueDate"
          hint={
            preview
              ? `La última cuota vence el ${formatDateLong(addMonthsCalendar(firstDueDate, Number(countValue) - 1))}.`
              : undefined
          }
          error={errors.firstDueDate?.message}
        >
          <Input id="firstDueDate" type="date" {...register("firstDueDate")} />
        </Field>
      </div>

      {preview ? (
        <div className="rounded-3xl bg-brand-dark p-4 text-white">
          <div className="flex items-center gap-2 text-xs font-medium text-white/70">
            <IconCalculator size={16} /> Estimación con cuota fija
          </div>
          <p className="mt-2 text-[28px] font-semibold tracking-[-0.02em]">
            {formatCOP(preview.installmentAmount)}
          </p>
          <p className="text-sm text-white/70">valor aproximado de cada cuota</p>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/15 pt-3 text-sm">
            <div>
              <p className="text-white/60">Interés total</p>
              <p className="font-medium">{formatCOP(preview.interest)}</p>
            </div>
            <div>
              <p className="text-white/60">Total a pagar</p>
              <p className="font-medium">{formatCOP(preview.total)}</p>
            </div>
          </div>
        </div>
      ) : null}

      {!editing ? (
        <div className="form-section">
          <div className="flex items-start gap-2">
            <IconInfoCircle size={18} className="mt-0.5 shrink-0 text-ink-faint" />
            <div>
              <h2 className="text-[15px] font-semibold text-ink">¿Ya llevas pagos?</h2>
              <p className="text-[13px] text-ink-soft">
                Registra cuántas cuotas ya pagaste para que tu historial y saldo empiecen al día.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Cuotas ya pagadas"
              htmlFor="historicalPaidInstallments"
              error={errors.historicalPaidInstallments?.message}
            >
              <Input
                id="historicalPaidInstallments"
                inputMode="numeric"
                placeholder="0"
                {...register("historicalPaidInstallments")}
              />
            </Field>
            {historical > 0 ? (
              <Field
                label="Último pago"
                htmlFor="historicalPaidOn"
                error={errors.historicalPaidOn?.message}
              >
                <Input
                  id="historicalPaidOn"
                  type="date"
                  max={today}
                  {...register("historicalPaidOn")}
                />
              </Field>
            ) : null}
          </div>
        </div>
      ) : null}

      <SubmitButton
        pending={pending}
        pendingLabel={editing ? "Guardando cambios…" : "Crear crédito"}
      >
        {editing ? "Guardar cambios" : "Crear crédito"}
      </SubmitButton>
    </form>
  );
}
