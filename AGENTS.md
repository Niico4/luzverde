# AGENTS.md

## Objetivo

LuzVerde es un MVP de finanzas personales móvil-first. La corrección financiera
y el aislamiento entre usuarios están por encima de la velocidad de entrega.

## Comandos

```bash
pnpm dev
pnpm lint
pnpm typecheck
pnpm test
pnpm test:db
pnpm test:e2e
pnpm build
```

Supabase local:

```bash
npx supabase start
npx supabase db reset
npx supabase migration up
npx supabase test db
npx supabase gen types typescript --local > src/lib/supabase/database.types.ts
```

No hay `psql` en el host; usa:

```bash
docker exec -i supabase_db_luzverde psql -U postgres -d postgres
```

## Reglas que no se deben romper

1. **Dinero**: `NUMERIC(14,2)`, redondeo por cuota, última cuota ajusta. Usa
   `Decimal.js` en TypeScript, nunca aritmética flotante para montos.
2. **Fechas**: fechas de negocio en `America/Bogota`; `date` para vencimientos y
   `timestamptz` solo para auditoría.
3. **Escrituras**: solo RPCs `SECURITY DEFINER`. `authenticated` tiene `SELECT`
   con RLS como máximo. No agregues escrituras directas desde el cliente.
4. **Pagos**: inmutables, cronológicos, idempotentes por usuario. No agregues
   endpoints de edición/borrado de pagos.
5. **Idempotencia**: toda mutación crítica acepta una llave única por usuario y
   devuelve el mismo resultado al repetir.
6. **Auth**: Supabase Auth es la única fuente de identidad. No dupliques
   contraseñas ni crees tablas de credenciales.
7. **Privacidad**: nunca caches HTML autenticado, respuestas de Supabase, API ni datos
   financieros. Las escrituras requieren conexión al servidor.
8. **UI**: Tabler Icons (`@tabler/icons-react`), Base UI para primitivas,
   Tailwind v4, mobile-first. No agregues lucide-react.
9. **Next.js 16**: la sesión se refresca en `src/proxy.ts`. No recrees
   `middleware.ts`.
10. **Secretos**: `SUPABASE_SECRET_KEY`, `CRON_SECRET` y credenciales SMTP solo en servidor. Nunca con prefijo `NEXT_PUBLIC_`.

## Dónde tocar

- Esquema/RLS/RPC: `supabase/migrations/` (nueva migración, no edites una ya
  aplicada en producción).
- Dominio y consultas: `src/modules/finance/`.
- Pantallas: `src/app/(app)/`.
- Primitivas visuales: `src/components/ui/`.
- Tokens de diseño: `src/app/globals.css` y `docs/UI_UX_GUIDELINES.md`.

## Verificación mínima antes de terminar

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm test:db && pnpm build
```

Si cambias el esquema, regenera `database.types.ts` y agrega una prueba pgTAP.
Si cambias reglas de dinero o fechas, agrega pruebas Vitest.
Si cambias un flujo de usuario, agrega o ajusta Playwright.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
