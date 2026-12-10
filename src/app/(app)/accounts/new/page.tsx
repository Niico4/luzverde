import { IconArrowLeft } from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AccountForm } from "@/modules/accounts/account-form";
import { requireUser } from "@/modules/auth/session";
import { getCategoryOptions } from "@/modules/categories/queries";

export const metadata: Metadata = { title: "Nueva cuenta simple" };

export default async function NewAccountPage() {
  await requireUser();
  const categories = await getCategoryOptions("SIMPLE_ACCOUNT");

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
        <h1 className="text-[26px] font-bold tracking-[-0.02em]">Nueva cuenta simple</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Registra una deuda o un cobro único con su fecha de vencimiento.
        </p>
      </div>
      <AccountForm categories={categories} />
    </div>
  );
}
