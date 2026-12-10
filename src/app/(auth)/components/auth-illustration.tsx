import { Card, Separator } from '@heroui/react';
import {
  IconArrowDownLeft,
  IconCalendarEvent,
  IconCheck,
  IconWifi,
} from '@tabler/icons-react';

const rings = [64, 84, 104, 124];

export const AuthIllustration = () => {
  return (
    <div aria-hidden="true" className="relative isolate w-full select-none">
      {/* Background rings */}
      <div className="pointer-events-none absolute inset-0 -z-10 flex items-center justify-center">
        {rings.map((size) => (
          <div
            key={size}
            className="absolute aspect-square rounded-full border border-white/10"
            style={{ width: `${size}%` }}
          />
        ))}
      </div>

      {/* Decorative depth */}
      <div className="absolute inset-x-3 top-3 -bottom-3 -z-10 rounded-xl bg-white/10" />

      <Card
        variant="default"
        className="bg-surface text-foreground shadow-float relative gap-5 rounded-xl p-5 xl:p-6"
      >
        {/* Heading */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="typography--body-xs text-muted">Esta semana</p>

            <p className="typography--h2 font-semibold">Próximos compromisos</p>
          </div>

          <div className="bg-accent-soft text-accent flex size-10 shrink-0 items-center justify-center rounded-sm">
            <IconCalendarEvent size={20} stroke={1.5} />
          </div>
        </div>

        <Separator />

        {/* Upcoming commitments */}
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="bg-outflow/10 text-outflow flex size-10 shrink-0 items-center justify-center rounded-sm">
              <IconWifi size={20} stroke={1.5} />
            </div>

            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="typography--body-sm font-medium">Internet hogar</p>

              <p className="typography--body-xs text-muted">
                Por pagar · 12 dic.
              </p>
            </div>

            <p className="typography--body-sm shrink-0 font-semibold tabular-nums">
              $ 89.900
            </p>
          </div>

          <Separator />

          <div className="flex items-center gap-3">
            <div className="bg-accent-soft text-accent flex size-10 shrink-0 items-center justify-center rounded-sm">
              <IconArrowDownLeft size={20} stroke={1.5} />
            </div>

            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="typography--body-sm font-medium">
                Trabajo freelance
              </p>

              <p className="typography--body-xs text-muted">
                Por recibir · 15 dic.
              </p>
            </div>

            <p className="typography--body-sm text-accent shrink-0 font-semibold tabular-nums">
              $ 450.000
            </p>
          </div>
        </div>

        {/* Financial status */}
        <div className="bg-accent-soft text-accent flex items-center gap-2 rounded-sm px-3 py-2.5">
          <IconCheck size={16} stroke={1.75} className="shrink-0" />

          <p className="typography--body-xs font-medium">
            Estás al día con tus compromisos.
          </p>
        </div>
      </Card>
    </div>
  );
};
