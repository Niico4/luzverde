# Garantías de seguridad (SEC-QA)

Fecha de validación: 2026-12-12. Alcance: SEC-01A, SEC-01B, SEC-02, SEC-03 y
SEC-04 sobre el árbol de trabajo actual. No se modificó el entorno habitual de
desarrollo ni producción.

## Método y entornos

- Stack de actualización desechable `lvsec01` (puertos 5532x) para aplicar las
  migraciones nuevas sobre un historial existente.
- Stack de instalación limpia desechable `lvsec04clean` (puertos 5542x) para
  reproducir el esquema desde cero.
- Aplicación Next.js desechable en `127.0.0.1:3188`, construida desde el código
  actual con `pnpm install --offline` y apuntando al proxy de fallos de Auth en
  `127.0.0.1:56319` (upstream `127.0.0.1:55321`).
- Usuarios sintéticos creados por las propias pruebas. Sin credenciales reales ni
  datos financieros de terceros.

## Garantías por bloque

Las cifras de esta captura corresponden al cierre de SEC. PERF-02 añadió
después una firma autorizada a `authenticated`; la matriz pgTAP es el
inventario vigente.

La [comprobación final](security-evidence/CONSOLIDACION.md#comprobaciones-para-el-commit-único)
actualiza la garantía de cierre no confirmado y verifica los permisos
efectivos de los roles públicos.

| Bloque  | Garantía                                                                                                                                                                          | Archivos responsables                                                                                                                                                                                                                                                  | Pruebas que la sostienen                                                                                                                                                                                         | Límites                                                                                                                            |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| SEC-01A | Toda lectura/escritura de datos financieros exige sesión activa verificada en servidor; una sesión revocada deja de acceder a tablas, vistas y RPC.                               | `supabase/migrations/20261211160458_enforce_active_user_sessions.sql`, `src/lib/supabase/middleware.ts`, `src/modules/auth/session.ts`, `src/modules/auth/identity.ts`                                                                                                 | `supabase/tests/08_active_sessions.test.sql`, `supabase/tests-http/active-sessions.mjs`, `e2e/auth-availability.spec.ts`                                                                                         | La detección en una pestaña inactiva no es inmediata; se aplica en la siguiente petición o navegación.                             |
| SEC-01B | El cierre no confirmado retira la interfaz privada hasta una nueva verificación del servidor por navegación completa.                                                             | `src/modules/auth/auth-session-provider.tsx`, `src/modules/auth/logout-notice.ts`, `src/app/(app)/settings/sign-out-form.tsx`, `src/components/layout/nav/account-menu.tsx`, `src/app/(auth)/login/page.tsx`                                                           | `e2e/secure-sign-out.spec.ts`, `src/modules/auth/test/use-sign-out.test.tsx`, `src/modules/auth/test/sign-out.test.ts`                                                                                           | Perder la respuesta impide recibir la cookie de aviso; el proveedor muestra su propio aviso sin afirmar que la sesión es inválida. |
| SEC-03  | Las respuestas de datos no autorizadas no se degradan a datos vacíos ni a error genérico; la agenda muestra un bloque local reintentable y las respuestas privadas no se cachean. | `src/lib/supabase/authorization-error.ts`, `src/lib/supabase/read-result.ts`, `src/modules/finance/agenda-contracts.ts`, `src/modules/finance/maintenance-contracts.ts`, `src/app/api/agenda/route.ts`, `src/app/(app)/dashboard/_components/agenda/weekly-agenda.tsx` | `src/lib/supabase/authorization-error.test.ts`, `src/modules/finance/agenda-contracts.test.ts`, `src/app/api/agenda/route.test.ts`, `e2e/financial-maintenance.spec.ts`, `e2e/browser-session-isolation.spec.ts` | Un `401` ambiguo se trata como bloque local, no como revocación confirmada.                                                        |
| SEC-02  | Una sesión confirmada como inválida retira la UI privada sin ofrecer acciones de cierre ni conservar cookies; el resto de sesiones del mismo usuario sigue operando.              | `src/modules/auth/identity.ts`, `src/modules/auth/auth-session-provider.tsx`, `src/lib/supabase/middleware.ts`, `src/app/(app)/layout.tsx`                                                                                                                             | `src/modules/auth/identity.test.ts`, `src/modules/auth/session.test.ts`, `e2e/auth-availability.spec.ts`, `supabase/tests-http/active-sessions.mjs`                                                              | La retirada ocurre al confirmar el estado, no por temporizador en pestañas ociosas.                                                |
| SEC-04  | Cada función propia tiene EXECUTE explícito por firma; `anon` no ejecuta RPC propias, `authenticated` solo las 32 justificadas y `service_role` solo las 6 administrativas.       | `supabase/migrations/20261212184149_harden_function_execute_privileges.sql`, `supabase/tests/09_function_execute_privileges.test.sql`, `docs/SQL_FUNCTION_PRIVILEGES.md`                                                                                               | `supabase test db` (548 pruebas), `supabase/tests-http/active-sessions.mjs`, evidencia en `docs/security-evidence/SEC-04.md`                                                                                     | No demuestra qué consumidores externos con `service_role` llaman a las RPC restringidas.                                           |

## Matriz de verificación ejecutada

| Comprobación                                                          | Resultado                                                                                                                                                                                             |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| pgTAP instalación limpia (`lvsec04clean`)                             | 548 pruebas, 9 archivos, 0 fallos                                                                                                                                                                     |
| pgTAP actualización (`lvsec01`)                                       | 548 pruebas, 9 archivos, 0 fallos                                                                                                                                                                     |
| Concurrencia SQL (`supabase/concurrency/financial.test.sql`)          | 15 pruebas, 0 fallos                                                                                                                                                                                  |
| HTTP reales (`supabase/tests-http/active-sessions.mjs`)               | Aislamiento entre dos usuarios, RPC/tablas/vistas, GraphQL, revocación, sesión hermana, JWT expirado/alterado, denegaciones por rol                                                                   |
| Roles y PostgREST                                                     | OpenAPI con 0/32/6 RPC propias para `anon`/`authenticated`/`service_role`; `auth.sessions` y `luzverde_private` responden 406                                                                         |
| Automatizaciones                                                      | `/api/cron/daily` y `/api/cron/deliveries` responden 200; pg_cron ejecutó los jobs; Mailpit recibió el correo; mantenimiento, recurrencias y entrega cubiertos por pgTAP 06/07 y E2E de mantenimiento |
| Vitest                                                                | 226 pruebas, 18 archivos, 0 fallos                                                                                                                                                                    |
| Playwright agrupado (RES-01, SEC-01B/02/03, aislamiento de navegador) | 29 pruebas, 0 fallos                                                                                                                                                                                  |
| TypeScript                                                            | 22 diagnósticos preexistentes, idénticos al baseline                                                                                                                                                  |
| `git diff --check`                                                    | Limpio                                                                                                                                                                                                |
| Lint                                                                  | Bloqueado por configuración preexistente de Biome                                                                                                                                                     |
| Build                                                                 | Bloqueado por los 22 diagnósticos preexistentes                                                                                                                                                       |

## Hallazgos de SEC-QA

1. **Regresión de prueba corregida (sin impacto de producto).**
   `e2e/secure-sign-out.spec.ts` esperaba el texto `Cierre de sesión parcial`,
   pero la pantalla implementada muestra `Cierre de sesión no confirmado`. Cinco
   pruebas fallaban en la primera ejecución sobre código actual. Se alineó la
   expectativa con la copia implementada; las 11 pruebas del archivo pasan.
   La ejecución verde anterior de SEC-03 se había hecho contra una copia
   desactualizada de la aplicación.

2. **Integración de pruebas corregida.**
   `pnpm test` recolectaba los `e2e/**/*.spec.ts` como suites de Vitest y fallaba
   con 7 suites, aunque las 226 pruebas unitarias pasaban. `vitest.config.ts`
   ahora excluye `e2e/**`. `pnpm test` queda en 18 archivos y 226 pruebas verdes.

3. **Sin bloqueadores de seguridad.**
   No se observó acceso cruzado entre usuarios, reutilización de datos
   financieros ajenos en el mismo navegador, ejecución de RPC restringidas ni
   exposición de `auth.sessions` o `luzverde_private` por PostgREST.

4. **Problemas preexistentes (QA-01), ajenos a SEC.**
   22 errores de TypeScript en rutas tipadas bloquean `pnpm build`; el lint está
   bloqueado por `tailwind.stylesheet` apuntando a `./app/globals.css` en lugar
   de `src/app/globals.css`. No se corrigieron en esta fase.

5. **Limitaciones del entorno de validación.**
   El inicio del OAuth real de Google no se validó (sin credenciales reales).
   El comportamiento de caché de producción detrás de CDN no se midió; solo se
   verificó en la aplicación local (`no-store` y `private, no-store`).

## Riesgos residuales

- Una pestaña inactiva no detecta por sí sola una revocación; la sesión se corta
  en la siguiente petición.
- Un `401` ambiguo del API de datos se presenta como bloque local, no como sesión
  inválida confirmada. Es deliberado para no expulsar por fallos transitorios.
- `service_role` conserva acceso amplio a tablas y a 6 funciones; su clave sigue
  siendo un secreto de servidor.
- Los grants de funciones son explícitos por migración; una función futura sin
  ACL explícita nacerá con los defaults de PostgreSQL/Supabase hasta que la
  matriz pgTAP lo detecte.

## Requisitos previos al despliegue

1. Resolver QA-01 (TypeScript y Biome) para poder construir y desplegar.
2. Confirmar con operaciones que ningún consumidor externo con `service_role`
   invoca generadores, registro de eventos, auxiliares o RPC de usuario cuyos
   grants se retiraron.
3. Respaldar la base y exportar `pg_proc.proacl` antes de aplicar
   `20261212184149_harden_function_execute_privileges.sql`.
4. Aplicar las tres migraciones nuevas en orden y ejecutar `NOTIFY pgrst,
   'reload schema'`; verificar el OpenAPI resultante (0/32/6).
5. Validar el OAuth real de Google y el comportamiento de caché del despliegue.
6. Revisar que el entorno de producción exponga solo el esquema `public` por
   PostgREST y que `auth.sessions` siga fuera del API.

## Veredicto SEC-QA

La fase SEC puede cerrarse localmente: SEC-01A, SEC-01B, SEC-02, SEC-03 y SEC-04
quedan implementados y verificados con pruebas permanentes, sin bloqueadores de
seguridad encontrados y sin regresiones funcionales abiertas atribuibles a SEC.
El cierre no habilita el despliegue por sí solo: QA-01 y la auditoría de
consumidores externos con `service_role` siguen siendo requisitos previos.
