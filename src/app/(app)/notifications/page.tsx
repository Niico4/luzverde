import {
  IconAlertTriangle,
  IconBell,
  IconCalendar,
  IconChevronRight,
  IconClock,
  IconCoin,
  IconInfoCircle,
} from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, EmptyState } from "@/components/ui/card";
import { formatDateLong } from "@/lib/dates";
import { formatCOP } from "@/lib/money";
import { requireUser } from "@/modules/auth/session";
import { MarkAllReadButton, MarkReadButton } from "@/modules/notifications/notification-actions";
import { getNotifications } from "@/modules/notifications/queries";

export const metadata: Metadata = { title: "Notificaciones" };

const typeMeta: Record<string, { label: string; tone: "info" | "warning" | "danger" | "success" }> =
  {
    DUE_SOON: { label: "Próximo vencimiento", tone: "warning" },
    DUE_TODAY: { label: "Vence hoy", tone: "info" },
    OVERDUE_2_DAYS: { label: "Vencida", tone: "danger" },
    OVERDUE_7_DAYS: { label: "Vencida hace una semana", tone: "danger" },
  };

function notificationHref(details: unknown): string | null {
  if (!details || typeof details !== "object") return null;
  const data = details as Record<string, unknown>;
  if (typeof data.credit_id === "string") return `/credits/${data.credit_id}`;
  if (typeof data.account_id === "string") return `/accounts/${data.account_id}`;
  return null;
}

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requireUser();
  const requested = Number((await searchParams).page);
  const page =
    Number.isSafeInteger(requested) && requested > 0 && requested <= 2147483647 ? requested : 1;
  const { groups, unread, total } = await getNotifications(page);

  return (
    <div className="pb-6">
      <header className="mb-5 flex items-start justify-between gap-4 pt-2">
        <div>
          <h1 className="text-[26px] font-bold tracking-[-0.02em]">Notificaciones</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Recordatorios de tus pagos y cobros más importantes.
          </p>
        </div>
        <Badge tone={unread > 0 ? "danger" : "success"}>
          {unread > 0 ? `${unread} sin leer` : "Al día"}
        </Badge>
      </header>

      {unread > 0 ? (
        <div className="mb-4 flex justify-end">
          <MarkAllReadButton />
        </div>
      ) : null}

      {groups.length === 0 ? (
        <EmptyState
          icon={<IconBell size={24} />}
          title="Sin notificaciones"
          description="Cuando una cuota esté por vencer o se atrase, aparecerá aquí un recordatorio."
        />
      ) : (
        <div className="space-y-5">
          {groups.map((group) => (
            <section key={`${group.day}-${group.notification_type}`} className="space-y-2">
              <h2 className="rounded-lg bg-surface-subtle px-3 py-2 text-sm font-semibold">
                {typeMeta[group.notification_type]?.label ?? "Recordatorios"} ·{" "}
                {formatDateLong(group.day)} ({group.items.length})
              </h2>
              {group.items.map((notification) => {
                const meta = typeMeta[notification.notification_type] ?? {
                  label: "Recordatorio",
                  tone: "info" as const,
                };
                const href = notification.simple_account_id
                  ? `/accounts/${notification.simple_account_id}`
                  : notificationHref(notification.details);
                const amount = notification.amount_decimal;
                const Icon = notification.notification_type.startsWith("OVERDUE")
                  ? IconAlertTriangle
                  : notification.notification_type === "DUE_TODAY"
                    ? IconClock
                    : notification.notification_type === "DUE_SOON"
                      ? IconCalendar
                      : IconInfoCircle;
                return (
                  <Card
                    key={notification.id}
                    className="rounded-none border-0 border-b border-line px-0 py-4 shadow-none"
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl ${
                          meta.tone === "danger"
                            ? "bg-danger/10 text-error"
                            : meta.tone === "warning"
                              ? "bg-warning/15 text-[#8a5a00]"
                              : "bg-info/10 text-info"
                        }`}
                      >
                        <Icon size={18} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs text-ink-soft">
                            {notification.is_read ? "Leída" : "Sin leer"}
                          </span>
                          {!notification.is_read ? (
                            <span className="size-2 rounded-full bg-brand" />
                          ) : null}
                        </div>
                        <p className="mt-1.5 text-[14px] font-semibold">{notification.title}</p>
                        <p className="text-[13px] text-ink-soft">{notification.message}</p>
                        {amount !== null ? (
                          <p className="mt-1 flex items-center gap-1 text-[13px] font-medium text-ink">
                            <IconCoin size={14} /> {formatCOP(amount)}
                          </p>
                        ) : null}
                        <div className="mt-2 flex items-center gap-3">
                          {href ? (
                            <Link
                              href={href}
                              className="inline-flex min-h-11 items-center gap-1 text-[12px] font-medium text-brand"
                            >
                              Ver obligación <IconChevronRight size={14} />
                            </Link>
                          ) : null}
                          {!notification.is_read ? <MarkReadButton id={notification.id} /> : null}
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </section>
          ))}
        </div>
      )}
      <nav className="mt-4 flex justify-between" aria-label="Historial">
        {page > 1 && <Link href={`/notifications?page=${page - 1}`}>Anterior</Link>}
        {page * 10 < total && <Link href={`/notifications?page=${page + 1}`}>Siguiente</Link>}
      </nav>
    </div>
  );
}
