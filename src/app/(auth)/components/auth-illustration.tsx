import { Card, Separator } from '@heroui/react';
import {
  IconArrowDownLeft,
  IconArrowUpRight,
  IconCalendar,
  IconCircleCheck,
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

      <Card className="bg-surface text-surface-foreground relative gap-5 rounded-xl p-5 shadow-lg xl:p-6">
        {/* Heading */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="typography--body-xs text-muted">Esta semana</p>

            <p className="typography--h2 font-semibold">Próximos compromisos</p>
          </div>

          <div className="bg-default text-muted flex size-10 shrink-0 items-center justify-center rounded-xl">
            <IconCalendar size={20} strokeWidth={1.75} />
          </div>
        </div>

        <Separator />

        {/* Upcoming commitments */}
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="bg-default text-muted flex size-10 shrink-0 items-center justify-center rounded-xl">
              <IconArrowUpRight size={20} strokeWidth={1.75} />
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
            <div className="bg-default text-muted flex size-10 shrink-0 items-center justify-center rounded-xl">
              <IconArrowDownLeft size={20} strokeWidth={1.75} />
            </div>

            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="typography--body-sm font-medium">
                Trabajo freelance
              </p>

              <p className="typography--body-xs text-muted">
                Por recibir · 15 dic.
              </p>
            </div>

            <p className="typography--body-sm shrink-0 font-semibold tabular-nums">
              $ 450.000
            </p>
          </div>
        </div>

        {/* Financial status */}
        <div className="bg-success-soft text-success-soft-foreground flex items-center gap-2 rounded-xl px-3 py-2.5">
          <IconCircleCheck size={16} strokeWidth={1.75} className="shrink-0" />

          <p className="typography--body-xs font-medium">
            Estás al día con tus compromisos.
          </p>
        </div>
      </Card>
    </div>
  );
};
