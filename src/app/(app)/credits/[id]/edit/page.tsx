import { IconArrowLeft } from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/modules/auth/session";
import { CreditForm } from "@/modules/credits/credit-form";
import { getCreditDetail } from "@/modules/finance/queries";

export const metadata: Metadata = { title: "Editar crédito" };

export default async function EditCreditPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const detail = await getCreditDetail(id);
  if (!detail) notFound();

  const hasPayments =
    detail.payments.length > 0 ||
    detail.installments.some(
      (installment) => installment.state === "paid" || installment.state === "paid_late",
    );

  if (detail.credit.state !== "active" || hasPayments) {
    return (
      <div className="pt-2">
        <Link
          href={`/credits/${id}`}
          className="inline-flex items-center gap-1 text-sm text-ink-soft"
        >
          <IconArrowLeft size={17} /> Volver al crédito
        </Link>
        <div className="mt-6 rounded-3xl border border-line bg-surface p-5">
          <h1 className="text-xl font-bold">No se puede editar este crédito</h1>
          <p className="mt-2 text-sm text-ink-soft">
            Ya tiene pagos registrados o está cerrado. Los cambios afectarían tu historial
            financiero.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-6">
      <div className="pt-2">
        <Link
          href={`/credits/${id}`}
          className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-ink-soft"
        >
          <IconArrowLeft size={17} /> Volver
        </Link>
      </div>
      <div className="mt-4 mb-6">
        <h1 className="text-[26px] font-bold tracking-[-0.02em]">Editar crédito</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Solo puedes cambiar las condiciones mientras no existan pagos.
        </p>
      </div>
      <CreditForm categories={detail.categoryOptions} credit={detail.credit} />
    </div>
  );
}
