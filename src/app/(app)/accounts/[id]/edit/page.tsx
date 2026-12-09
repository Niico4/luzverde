import { IconArrowLeft } from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AccountForm } from "@/modules/accounts/account-form";
import { requireUser } from "@/modules/auth/session";
import { getAccountDetail } from "@/modules/finance/queries";

export const metadata: Metadata = { title: "Editar cuenta simple" };

export default async function EditAccountPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const detail = await getAccountDetail(id);
  if (!detail) notFound();

  const blocked =
    detail.payments.length > 0 || detail.reschedules.length > 0 || detail.account.state === "paid";

  if (blocked) {
    return (
      <div className="pt-2">
        <Link
          href={`/accounts/${id}`}
          className="inline-flex items-center gap-1 text-sm text-ink-soft"
        >
          <IconArrowLeft size={17} /> Volver a la cuenta
        </Link>
        <div className="mt-6 rounded-3xl border border-line bg-surface p-5">
          <h1 className="text-xl font-bold">No se puede editar esta cuenta</h1>
          <p className="mt-2 text-sm text-ink-soft">
            Ya tiene pagos o reprogramaciones registradas. Para cambiar la fecha usa Reprogramar.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-6">
      <div className="pt-2">
        <Link
          href={`/accounts/${id}`}
          className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-ink-soft"
        >
          <IconArrowLeft size={17} /> Volver
        </Link>
      </div>
      <div className="mt-4 mb-6">
        <h1 className="text-[26px] font-bold tracking-[-0.02em]">Editar cuenta</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Puedes ajustar los datos mientras no haya pagos registrados.
        </p>
      </div>
      <AccountForm categories={detail.categoryOptions} account={detail.account} />
    </div>
  );
}
