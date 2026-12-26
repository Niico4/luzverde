# Pruebas E2E locales

Ejecuta `pnpm test:e2e` con Supabase local y Mailpit. Para usar una instancia
aislada, inicia la aplicación con la URL y la clave pública de esa instancia,
configura su URL de aplicación en las redirecciones de Supabase Auth y pasa
`PLAYWRIGHT_BASE_URL`, `PLAYWRIGHT_AUTH_URL` y `PLAYWRIGHT_MAILPIT_URL` con los
orígenes locales correspondientes. Las confirmaciones pasan por el buzón local;
no utilices SMTP ni datos de producción.

## Escenarios con fixtures adicionales

La ejecución estándar omite 17 escenarios opcionales. Los demás usan la
aplicación, PostgreSQL y Supabase Auth locales sin inyectar estos fallos.

| Escenarios                               | Configuración y motivo                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 9 de `auth-availability.spec.ts`         | `SEC02_STACK` debe apuntar al directorio de un Supabase local desechable con Auth, REST y clave de servicio disponibles para crear cuentas sintéticas y revocar sus sesiones. `SEC02_FAULT_FILE` identifica el fichero de control de un proxy local de fallos entre la aplicación y Supabase. Se necesitan ambos para probar la indisponibilidad real del transporte, además de tokens inválidos y rotación de cookies. |
| 1 de `browser-session-isolation.spec.ts` | Solo requiere `SEC02_STACK`. Crea marcadores financieros usando los tokens de dos cuentas distintas y verifica que el navegador no reutilice datos tras cambiar de cuenta.                                                                                                                                                                                                                                              |
| 5 de `secure-sign-out.spec.ts`           | Requieren `SEC02_FAULT_FILE` y el proxy activo para provocar errores en el cierre remoto y comprobar qué ocurre cuando el navegador pierde todo o parte de la respuesta del Server Action.                                                                                                                                                                                                                              |
| 1 de `financial-maintenance.spec.ts`     | Requiere `RES01_LOCAL_FAULT=1` y `RES01_LOCAL_DB_CONTAINER` con el nombre del contenedor desechable. Instala temporalmente un trigger que falla únicamente para el usuario sintético; el test retira el trigger y su función al terminar.                                                                                                                                                                               |
| 1 de `incomes.spec.ts`                   | Requiere `INCOME_CREATE_FAULT_FILE` y el proxy activo para cortar la respuesta de `POST /rest/v1/rpc/create_income` después de que PostgreSQL confirme la creación y comprobar que el formulario no duplica el ingreso al reintentar.                                                                                                                                                                                   |

`SEC02_STACK` se usa para acceder directamente a las fixtures de Supabase. Al
usar el proxy, configura la aplicación con la URL del proxy y conserva
`PLAYWRIGHT_AUTH_URL` apuntando al origen directo para los enlaces de Mailpit.
El fichero de control parte en `healthy`. El proxy debe dejar pasar las
peticiones normales y aplicar estos modos:

- `unavailable`, `rate`, `timeout` y `network`: responder con HTTP 503, 429,
  408 o cortar la conexión, respectivamente, en `/auth/v1/user`.
- `logout-unavailable`: responder con HTTP 503 solo en `/auth/v1/logout`.
- `agenda-without-jwt`: retirar `Authorization` solo en
  `/rest/v1/rpc/get_agenda_week_snapshot`.
- `income-create-drop-response`: descartar la respuesta de un
  `POST /rest/v1/rpc/create_income` exitoso para cortar la conexión entre
  Supabase y la aplicación.

El proxy debe permitir renovar el token para que la prueba pueda verificar
la rotación de cookies antes de que falle la verificación de identidad.

Usa un solo worker cuando habilites el proxy: las pruebas comparten su fichero
de control. Tener solo un fichero o apuntarlo a la base habitual no habilita
una prueba de inyección válida. Esta suite no inicia el proxy por sí sola.
