import { IconArrowLeft } from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/modules/auth/session";
import { getCategoryOptions } from "@/modules/categories/queries";
import { CreditForm } from "@/modules/credits/credit-form";

export const metadata: Metadata = { title: "Nuevo crédito" };

export default async function NewCreditPage() {
  await requireUser();
  const categories = await getCategoryOptions("CREDIT");

  return (
    <div className="pb-6">
      <div className="pt-2">
        <Link
          href="/obligations"
          className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-ink-soft"
        >
          <IconArrowLeft size={17} /> Volver
        </Link>
      </div>
      <div className="mt-4 mb-6">
        <h1 className="text-[26px] font-bold tracking-[-0.02em]">Nuevo crédito</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Ingresa las condiciones y te mostraremos el plan de cuotas.
        </p>
      </div>
      <CreditForm categories={categories} />
    </div>
  );
}
