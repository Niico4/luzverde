import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card } from "@/components/ui/card";
import { formatDateLong, todayInBogota } from "@/lib/dates";
import { formatCOP } from "@/lib/money";
import { getIncomeDetail } from "@/modules/finance/queries";
import { incomeFilters, incomeHref } from "@/modules/incomes/filters";
import { IncomeActions } from "@/modules/incomes/income-actions";
export default async function IncomeDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string; tipo?: string }>;
}) {
  const { id } = await params;
  const income = await getIncomeDetail(id);
  if (!income) notFound();
  const { state, type } = incomeFilters(await searchParams);
  const back = incomeHref(state, type);
  const frequency = { WEEKLY: "Semanal", SEMIMONTHLY: "Quincenal", MONTHLY: "Mensual" };
  return (
    <div className="space-y-4 pb-6">
      <Link className="agenda-link" href={back}>
        Volver a ingresos
      </Link>
      <h1 className="text-2xl font-semibold">{income.title}</h1>
      <Card className="border-0 bg-mint-soft shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium text-brand-dark">Importe del ingreso</p>
          <Badge tone="brand">{income.state === "received" ? "Recibido" : "Por recibir"}</Badge>
        </div>
        <p className="mt-1 text-3xl font-semibold tracking-tight">{formatCOP(income.amount)}</p>
      </Card>
      <section className="space-y-2 border-y border-line py-4 text-sm">
        <h2 className="font-semibold">Datos del ingreso</h2>
        <p>Fecha prevista: {formatDateLong(income.scheduled_date)}</p>
        {income.received_business_date && (
          <p>Recibido el {formatDateLong(income.received_business_date)}</p>
        )}
        <p>{income.category?.name ?? "Sin categoría"}</p>
        <p>
          {income.recurring_frequency
            ? frequency[income.recurring_frequency]
            : income.recurrence_anchor || income.generated_period
              ? "De una serie recurrente"
              : "Ingreso único"}
        </p>
        {income.description && <p>{income.description}</p>}
      </section>
      {income.parent_recurring_id && (
        <Link className="agenda-link" href={incomeHref(state, type, income.parent_recurring_id)}>
          Ver ingreso de origen y gestionar serie
        </Link>
      )}
      <IncomeActions
        back={back}
        today={todayInBogota()}
        income={{
          id,
          title: income.title,
          state: income.state,
          scheduledDate: income.scheduled_date,
          received: income.state === "received",
          isSeriesRoot: income.is_recurring && !income.parent_recurring_id,
        }}
      />
    </div>
  );
}
