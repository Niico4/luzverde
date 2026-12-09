"use client";

import { IconBell, IconDeviceMobile, IconDownload } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { getPublicEnv } from "@/config/public-env";
import { registerPushSubscriptionAction } from "@/modules/notifications/actions";

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const register = () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // The app keeps working online if registration fails.
      });
    };
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);
  return null;
}

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function InstallPwaButton() {
  const [promptEvent, setPromptEvent] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallEvent);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if (window.matchMedia("(display-mode: standalone)").matches) setInstalled(true);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) {
    return (
      <span className="inline-flex items-center gap-2 text-[13px] text-ink-soft">
        <IconDeviceMobile size={16} /> Instalada en este dispositivo
      </span>
    );
  }

  if (!promptEvent)
    return (
      <p className="text-sm text-ink-soft">
        Si tu navegador lo permite, usa «Añadir a pantalla de inicio» desde Compartir o el menú.
      </p>
    );

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={!promptEvent}
      onClick={async () => {
        if (!promptEvent) return;
        await promptEvent.prompt();
        await promptEvent.userChoice;
        setPromptEvent(null);
      }}
    >
      <IconDownload size={16} />
      Instalar app
    </Button>
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const output = new Uint8Array(rawData.length);
  for (let index = 0; index < rawData.length; index += 1) {
    output[index] = rawData.charCodeAt(index);
  }
  return output;
}

export function PushNotificationButton() {
  const [status, setStatus] = useState<
    "blocked" | "idle" | "unsupported" | "working" | "ready" | "error"
  >("idle");
  const [message, setMessage] = useState<string>();

  useEffect(() => {
    if (
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    ) {
      setStatus("unsupported");
      return;
    }
    if (Notification.permission === "denied") {
      setStatus("blocked");
      return;
    }
    navigator.serviceWorker.ready
      .then((registration) => registration.pushManager.getSubscription())
      .then((subscription) => {
        if (subscription) setStatus("ready");
      })
      .catch(() => undefined);
  }, []);

  if (status === "blocked")
    return (
      <p className="text-sm text-ink-soft">
        Permiso bloqueado en este dispositivo. Puedes cambiarlo en los ajustes del navegador.
      </p>
    );
  if (status === "unsupported") {
    return (
      <p className="text-[13px] text-ink-soft">
        Este navegador no admite notificaciones push. Puedes recibirlas por correo.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <Button
        variant="outline"
        size="sm"
        disabled={status === "working" || status === "ready"}
        onClick={async () => {
          const { vapidPublicKey } = getPublicEnv();
          if (!vapidPublicKey) {
            setStatus("error");
            setMessage(
              "Los avisos push aún no están disponibles. Puedes consultar tus avisos en Notificaciones.",
            );
            return;
          }
          setStatus("working");
          try {
            const permission = await Notification.requestPermission();
            if (permission !== "granted") {
              setStatus("error");
              if (permission === "denied") setStatus("blocked");
              setMessage("No se activaron los avisos en este dispositivo.");
              return;
            }
            const registration = await navigator.serviceWorker.ready;
            const subscription = await registration.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as BufferSource,
            });
            const json = subscription.toJSON();
            if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) {
              throw new Error("Suscripción incompleta");
            }
            const result = await registerPushSubscriptionAction({
              endpoint: json.endpoint,
              p256dh: json.keys.p256dh,
              auth: json.keys.auth,
              userAgent: navigator.userAgent,
            });
            setStatus(result.status === "success" ? "ready" : "error");
            setMessage(result.message);
          } catch {
            setStatus("error");
            setMessage("No pudimos activar las notificaciones en este dispositivo.");
          }
        }}
      >
        <IconBell size={16} />
        {status === "ready"
          ? "Suscripción en este dispositivo"
          : status === "working"
            ? "Activando…"
            : "Activar en este dispositivo"}
      </Button>
      {message ? (
        <p role="status" className="text-[13px] text-ink-soft">
          {message}
        </p>
      ) : null}
    </div>
  );
}
