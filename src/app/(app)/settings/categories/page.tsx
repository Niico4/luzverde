import { IconArrowLeft } from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/modules/auth/session";
import { CategoryManager } from "@/modules/categories/category-manager";
import { getAllCategories } from "@/modules/categories/queries";

export const metadata: Metadata = { title: "Categorías" };

export default async function CategoriesPage() {
  await requireUser();
  const categories = await getAllCategories();

  return (
    <div className="pb-6">
      <div className="pt-2">
        <Link
          href="/settings"
          className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-ink-soft"
        >
          <IconArrowLeft size={17} /> Ajustes
        </Link>
      </div>
      <div className="mt-4 mb-6">
        <h1 className="text-[26px] font-bold tracking-[-0.02em]">Categorías</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Clasifica créditos, cuentas e ingresos a tu manera.
        </p>
      </div>
      <CategoryManager categories={categories} />
    </div>
  );
}
