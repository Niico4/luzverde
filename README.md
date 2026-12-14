# LuzVerde

Aplicación móvil-first de finanzas personales para organizar créditos con
amortización, cuentas simples por pagar/cobrar, ingresos únicos o recurrentes y
recordatorios. Construida como monolito modular con Next.js App Router,
TypeScript estricto, Tailwind CSS v4, Base UI y Supabase.

## Requisitos

- Node.js 22+
- pnpm 10+
- Docker (Supabase local)
- Supabase CLI (`npx supabase`)

## Desarrollo local

```bash
pnpm install
npx supabase start
npx supabase db reset
cp .env.example .env.local
```

Completa `.env.local` con los valores locales:

```bash
npx supabase status -o env
```

Usa `API_URL` para `NEXT_PUBLIC_SUPABASE_URL` (`http://127.0.0.1:54321`),
`PUBLISHABLE_KEY` para `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y `SECRET_KEY`
para `SUPABASE_SECRET_KEY`. Genera un `CRON_SECRET` aleatorio de al menos 16
caracteres. Mantén la clave secreta en el servidor.

Playwright obtiene la URL y la clave publicable del Supabase local si no se
proporcionan explícitamente. En CI, inicia Supabase local antes de ejecutar E2E
o proporciona la URL y la clave publicable del entorno de pruebas.

```bash
pnpm dev
```

Abre `http://127.0.0.1:3000`. Registra una cuenta desde `/register`.

## Comandos

| Comando          | Descripción                            |
| ---------------- | -------------------------------------- |
| `pnpm dev`       | Servidor de desarrollo                 |
| `pnpm build`     | Build de producción                    |
| `pnpm start`     | Servir el build                        |
| `pnpm lint`      | Biome (lint + formato)                 |
| `pnpm lint:fix`  | Aplicar correcciones seguras           |
| `pnpm typecheck` | TypeScript estricto                    |
| `pnpm test`      | Pruebas unitarias (Vitest)             |
| `pnpm test:db`   | Pruebas SQL/RLS con pgTAP              |
| `pnpm test:e2e`  | Flujos E2E con Playwright              |
| `pnpm db:reset`  | Reiniciar Supabase local y migraciones |
| `pnpm db:types`  | Regenerar tipos de Supabase            |

## Arquitectura

- `src/app`: rutas App Router (auth, app, API cron).
- `src/modules`: dominio por módulo (`auth`, `finance`, `credits`,
  `accounts`, `incomes`, `categories`, `notifications`).
- `src/components/ui`: primitivas accesibles (botón, campo, sheet, nav).
- `src/lib`: dinero, fechas, Supabase, utilidades.
- `src/config`: validación de variables públicas y de servidor.
- `supabase/migrations`: esquema, RLS, RPCs transaccionales y automatización.
- `supabase/tests`: pruebas pgTAP de aislamiento, idempotencia y reglas.

Toda escritura financiera pasa por RPCs `SECURITY DEFINER`; los clientes solo
tienen `SELECT` y RLS. Las métricas se calculan en TypeScript con Decimal.js
sobre filas filtradas por RLS. La amortización autoritativa se calcula en SQL y
se usa también para la previsualización; las pruebas SQL la contrastan con
calendarios esperados calculados de forma independiente.

## Flujo de datos

1. El formulario valida con Zod + React Hook Form y llama una server action.
2. La server action valida de nuevo y ejecuta un RPC transaccional.
3. El RPC valida propiedad, estado, orden cronológico e idempotencia.
4. PostgreSQL registra el evento y actualiza saldos/estados atómicamente.
5. La pantalla se revalida y las métricas se recalculan desde la base.

## Demo financiera local (manual)

Con Docker, Node 22.6 o posterior, dependencias instaladas y las migraciones del
proyecto aplicadas **al stack local**, ejecuta desde la raíz:

```bash
pnpm db:start
pnpm demo:local
```

El comando obtiene la clave **publicable** de `supabase status` y solo admite
`http://127.0.0.1:54321`. No lee `.env`, no necesita clave administrativa y no
se invoca al iniciar la app, compilar o restablecer la base. Usa el registro
normal de Auth (confirmación por correo desactivada en la configuración local).

Abre la app configurada para ese mismo Supabase local e inicia sesión con el
correo que imprime el comando (`demo-AAAA-MM-DD@example.com`, fecha de Bogotá)
y contraseña **`LuzVerde-Demo-Local1`**. Una segunda ejecución el mismo día
reutiliza la cuenta y las llaves de las operaciones: permite reanudar un seed
interrumpido sin sumar otro abono. Al día siguiente crea una demo nueva sin
borrar ni desplazar la agenda anterior.

En **Inicio → Hoy** coinciden un pago, un cobro y un ingreso recibido. En
**Obligaciones** hay dos créditos activos (una cuota histórica pagada, otra
vencida y un vencimiento mañana), además de una cuenta por pagar y otra por
cobrar con abonos parciales. En una demo sin editar, **Inicio → Vencidos**
muestra 10 obligaciones: una cuota y nueve cuentas con saldo pendiente y fecha
anterior a hoy. **Ingresos** incluye un encargo único y series
mensuales y quincenales. Las categorías son propias de la cuenta; las próximas
ocurrencias, los vencidos y los avisos se generan con el mantenimiento normal
del usuario. Consulta **Notificaciones** en la app: la demo no envía recordatorios por correo.

## Pruebas

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm test:db
pnpm test:e2e
pnpm build
```

`pnpm test:db` ejecuta pgTAP y las pruebas con dos conexiones PostgreSQL
independientes en el contenedor local `supabase_db_luzverde`.

Las pruebas E2E usan Supabase local y crean usuarios únicos por ejecución. Si
usas un servidor ya iniciado:

```bash
PLAYWRIGHT_BASE_URL=http://127.0.0.1:3000 pnpm test:e2e
```

Consulta [los fixtures de Playwright](docs/PLAYWRIGHT.md) para ejecutar también
los escenarios de aislamiento y fallos controlados.

## Despliegue

Consulta el [orden de despliegue de las automatizaciones](docs/security-evidence/PERF-03.md#despliegue-y-reversión).
Resumen:

1. En un proyecto nuevo sin consumidores, instala las migraciones. Para actualizar
   un destino existente, sigue la [transición de OBS-01](docs/security-evidence/OBS-01.md#transición-y-reversión):
   primero SQL hasta PERF-02, después la aplicación estricta y por último SQL OBS-01.
2. Configura las variables de entorno en Vercel.
3. Configura Supabase Auth (Site URL y redirect URLs).
4. Verifica los dos jobs financieros de Supabase pg_cron y configura Vault para
   `/api/cron/deliveries`. `/api/cron/daily` usa `CRON_SECRET` y es solo para
   recuperación manual.
5. Configura SMTP para los correos de bienvenida y los recordatorios. Las notificaciones internas funcionan independientemente de la preferencia de correo.

El job de feedback se configura por separado y queda desactivado por defecto.
Consulta [la operación de feedback en Linear](docs/FEEDBACK_OPERATIONS.md).

## Decisiones de producto

Consulta [`docs/DECISIONS.md`](docs/DECISIONS.md) para las reglas resueltas
durante la implementación (liquidaciones, reprogramaciones, métricas,
recurrencia quincenal, pagos históricos y aislamiento).

### Actualización a la cola exclusiva de correo

Coordina la migración `20261210120000_email_only_notifications.sql` con la publicación de la web: pausa los despachadores, deja terminar los envíos en curso, aplica la migración y reactiva los cron con la nueva versión. No reinicies las reservas ni reencoles resultados SMTP inciertos.

Mantén `/sw.js` público en el mismo origen mientras existan clientes de la versión anterior. Es una respuesta de retirada: elimina únicamente `luzverde-shell-v1` y cancela el registro; la web nueva no registra ningún worker. Los navegadores que no vuelvan a conectarse no recibirán esa actualización.

Retira el archivo y su excepción en el proxy juntos, cuando ninguna versión soportada registre el worker y los registros HTTP no muestren solicitudes de actualización a `/sw.js` durante toda la ventana de soporte acordada para clientes inactivos. El silencio en los registros no demuestra que todos los dispositivos se hayan actualizado: si aún se debe atender a clientes que regresen después de esa ventana, conserva la respuesta.
