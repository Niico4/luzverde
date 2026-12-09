import {
  IconBell,
  IconCategory,
  IconChevronRight,
  IconDeviceMobile,
  IconLogout,
  IconShieldCheck,
  IconUser,
} from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";
import { InstallPwaButton, PushNotificationButton } from "@/components/pwa";
import { Card, SectionHeader } from "@/components/ui/card";
import { Sheet } from "@/components/ui/sheet";
import { SubmitButton } from "@/components/ui/submit-button";
import { signOutAction } from "@/modules/auth/actions";
import { requireUser } from "@/modules/auth/session";
import { NotificationPreferencesForm } from "@/modules/notifications/preferences-form";
import {
  getNotificationPreferences,
  getPushSubscriptionCount,
} from "@/modules/notifications/queries";

export const metadata: Metadata = { title: "Ajustes" };

function initials(first: string, last: string) {
  const value = `${first.charAt(0)}${last.charAt(0)}`.trim();
  return value || "LV";
}

export default async function SettingsPage() {
  const user = await requireUser();
  const [preferences, pushCount] = await Promise.all([
    getNotificationPreferences(),
    getPushSubscriptionCount(),
  ]);

  return (
    <div className="pb-6">
      <header className="mb-5 pt-2">
        <h1 className="text-[26px] font-bold tracking-[-0.02em]">Ajustes</h1>
        <p className="mt-1 text-sm text-ink-soft">Tu cuenta, recordatorios y organización.</p>
      </header>

      <Card className="flex items-center gap-3">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-dark text-lg font-semibold text-white">
          {initials(user.firstName, user.lastName)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold">{user.fullName}</p>
          <p className="truncate text-[13px] text-ink-soft">{user.email}</p>
        </div>
        <Link
          href="/settings/profile"
          className="inline-flex size-11 items-center justify-center rounded-full text-ink-soft hover:bg-surface-subtle"
          aria-label="Editar perfil"
        >
          <IconUser size={20} />
        </Link>
      </Card>

      <section className="mt-6">
        <SectionHeader title="Organización" />
        <div className="space-y-2">
          <Link
            href="/settings/categories"
            className="flex items-center gap-3 border-b border-line py-3"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-mint-soft text-brand-dark">
              <IconCategory size={18} />
            </span>
            <div className="flex-1">
              <p className="text-[14px] font-medium">Categorías</p>
              <p className="text-[12px] text-ink-soft">Crea, oculta y organiza tus categorías.</p>
            </div>
            <IconChevronRight size={18} className="text-ink-faint" />
          </Link>
          <Link href="/notifications" className="flex items-center gap-3 border-b border-line py-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-[#eef3ff] text-[#3a5f9d]">
              <IconBell size={18} />
            </span>
            <div className="flex-1">
              <p className="text-[14px] font-medium">Notificaciones</p>
              <p className="text-[12px] text-ink-soft">Revisa tus recordatorios recientes.</p>
            </div>
            <IconChevronRight size={18} className="text-ink-faint" />
          </Link>
        </div>
      </section>

      <section className="mt-6">
        <SectionHeader title="Recordatorios" />
        <Card className="space-y-4">
          <NotificationPreferencesForm
            pushEnabled={preferences.push_enabled}
            emailEnabled={preferences.email_enabled}
          />
          <div className="border-t border-line pt-4">
            <p className="mb-2 flex items-center gap-2 text-[14px] font-medium">
              <IconDeviceMobile size={17} /> Este dispositivo
            </p>
            <PushNotificationButton />
            <p className="mt-2 text-[11px] text-ink-faint">
              {pushCount > 0
                ? `${pushCount} dispositivo${pushCount === 1 ? "" : "s"} suscrito${pushCount === 1 ? "" : "s"}.`
                : "Aún no hay dispositivos suscritos."}
            </p>
          </div>
        </Card>
      </section>

      <section className="mt-6">
        <SectionHeader title="Aplicación" />
        <Card className="space-y-3">
          <div>
            <p className="text-[14px] font-medium">Instalar LuzVerde</p>
            <p className="text-[12px] text-ink-soft">Acceso rápido desde tu pantalla de inicio.</p>
          </div>
          <InstallPwaButton />
        </Card>
        <Card className="mt-3 flex items-start gap-3 bg-surface-subtle">
          <IconShieldCheck size={19} className="mt-0.5 shrink-0 text-brand" />
          <p className="text-[12px] text-ink-soft">
            Las operaciones financieras críticas se validan en el servidor. La app no guarda datos
            financieros en caché offline ni permite pagos sin conexión.
          </p>
        </Card>
      </section>

      <section className="mt-6">
        <SectionHeader title="Cuenta" />
        <div className="space-y-2">
          <Sheet
            title="¿Cerrar sesión?"
            trigger={
              <button
                type="button"
                className="flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-4 text-left"
              >
                <IconLogout size={19} className="text-error" />
                <span className="flex-1 text-[14px] font-medium text-error">Cerrar sesión</span>
              </button>
            }
          >
            <form action={signOutAction}>
              <SubmitButton>Confirmar cierre de sesión</SubmitButton>
            </form>
          </Sheet>
        </div>
      </section>
    </div>
  );
}
