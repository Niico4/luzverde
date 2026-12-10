import { Card } from "@/components/ui/card";

export default function Loading() {
  return (
    <Card className="space-y-4" role="status">
      <p className="text-sm font-medium text-ink-soft">Cargando pantalla…</p>
      <div className="space-y-3 motion-safe:animate-pulse" aria-hidden="true">
        <div className="h-6 w-2/3 rounded-lg bg-surface-input" />
        <div className="h-16 rounded-2xl bg-surface-input" />
      </div>
    </Card>
  );
}
