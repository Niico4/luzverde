# Rendimiento de navegación desplegada

## Producción: sesión autorizada, solo lectura

Origen `https://luzverde.nicoo.dev`, Chromium de escritorio, 15 de diciembre de 2026. Las regiones informadas son Vercel Washington D. C. (`iad1`) y Supabase Ohio (`us-east-2`). Los RSC inspeccionados devolvieron `x-vercel-id` con `iad1::iad1` y `x-vercel-cache: MISS`. Esto es compatible con la configuración informada; no identifica una inicialización en frío ni mide el enlace Vercel–Supabase.

Una navegación de Dashboard a Obligaciones produjo un RSC sin encabezado de prefetch (721 ms hasta el aborto registrado por DevTools) y ocho RSC especulativos: cuatro de detalles de cuentas y cuatro de formularios.

| Destino                      | Navegación | Prefetch de segmento | Prefetch de ruta |
| ---------------------------- | ---------: | -------------------: | ---------------: |
| Obligaciones                 |          1 |                    0 |                0 |
| Detalles de cuentas          |          0 |                    2 |                2 |
| Nueva cuenta / Nuevo crédito |          0 |                    2 |                2 |

La clasificación se basa en `next-router-prefetch` y `next-router-segment-prefetch`; se cuenta también el trabajo solicitado que el navegador abortó. Las variantes en dos fases no son necesariamente duplicados idénticos. No se encontró `router.prefetch` manual en `src/`. En una navegación posterior a Ingresos, se vio un RSC solicitado de 942 ms (abortado) y dos precargas de `/incomes/new` de 322 y 410 ms. El navegador emprendió precargas mientras aún figuraba trabajo del enlace solicitado; la muestra no aísla cuánto retraso causó esa superposición.

| Selección de formulario | Clic → campo visible y habilitado | TTFB RSC | Duración RSC observada | Descarga JS posterior, máximo |
| ----------------------- | --------------------------------: | -------: | ---------------------: | ----------------------------: |
| Nueva cuenta            |                          2.019 ms |   439 ms |                 936 ms |                        157 ms |
| Nuevo crédito           |                          2.029 ms |   531 ms |               1.026 ms |                        190 ms |
| Nuevo ingreso           |                          1.999 ms |   326 ms |                 880 ms |                        146 ms |

Al repetir los mismos tres destinos en la misma sesión, no se observaron nuevas descargas de JS después del clic. El RSC sí volvió a solicitarse:

| Selección repetida | Clic → campo visible y habilitado | TTFB RSC | Duración RSC observada |
| ------------------ | --------------------------------: | -------: | ---------------------: |
| Nueva cuenta       |                          1.069 ms |   474 ms |               1.026 ms |
| Nuevo crédito      |                            798 ms |   309 ms |                 751 ms |
| Nuevo ingreso      |                            738 ms |   362 ms |                 712 ms |

Una observación por caso y condición, desde el clic en el enlace de «Anotar» hasta el primer campo visible y habilitado. No se envió el formulario. DevTools registró los RSC de navegación con HTTP 200 seguido de `ERR_ABORTED` en el navegador, aunque el destino se mostró; la duración observada no equivale al tiempo total de ejecución de Vercel. Este marcador no prueba la primera entrada aceptada; el tramo restante después del JS en las primeras visitas no está atribuido a hidratación. En las tres repeticiones, en cambio, la espera coincidió casi por completo con el RSC. No se puede concluir que la precarga del menú ya tuviera el formulario listo.

## Causa demostrada y cambio

Las tarjetas de cuentas, créditos, movimientos de Obligaciones y la lista de ingresos usan `Link` hacia detalles privados. Los detalles visibles se precargan sin intención explícita y el trabajo crece con el número de enlaces. El parche desactiva el prefetch solo en esas tarjetas. Conserva el comportamiento de las secciones principales y de los formularios; al pulsar un detalle, Next sigue navegando con el router y obtiene datos actuales. La contrapartida es que la primera visita a un detalle no puede aprovechar una precarga de su tarjeta.

El matcher de `src/proxy.ts` incluye los RSC privados. En una sesión activa, `src/lib/supabase/middleware.ts` verifica identidad y después aceptación legal también para el prefetch que llega al proxy. Eso no implica que todos los prefetch ejecuten la página: el perfil y las consultas de render requieren que se ejecute el segmento correspondiente. La traza local de una visita efectiva a un formulario observó seis viajes: Auth del proxy, aceptación, Auth del render, perfil y dos lecturas de categorías en paralelo. El navegador remoto no observa los saltos internos. No se han eliminado controles, alterado la invalidación global ni cambiado infraestructura.

## Validación local del parche

Build de producción, Node 22.24.0, fixture demo, cinco contextos nuevos por condición. Se abre el listado, se espera a que termine la ráfaga de precargas y luego se pulsa el primer detalle. Los conteos son medianas antes → después en la ventana del listado, incluida su navegación de documento. Pixel 7 es emulación del dispositivo, sin latencia móvil añadida en esta prueba.

| Perfil / listado      | Prefetch de detalles | Prefetch total |    Auth | Aceptación | Perfil | Detalle visible p50/p95, ms |
| --------------------- | -------------------: | -------------: | ------: | ---------: | -----: | --------------------------- |
| Escritorio / Cuentas  |                8 → 0 |        19 → 11 | 21 → 13 |    20 → 12 |  1 → 1 | 79,3/91,0 → 82,3/100,7      |
| Escritorio / Ingresos |                7 → 0 |         15 → 8 | 17 → 10 |     16 → 9 |  1 → 1 | 60,9/71,2 → 48,9/60,2       |
| Pixel 7 / Cuentas     |                2 → 0 |        13 → 11 | 15 → 13 |    14 → 12 |  1 → 1 | 87,2/99,5 → 80,1/114,2      |
| Pixel 7 / Ingresos    |                6 → 0 |         14 → 8 | 16 → 10 |     15 → 9 |  1 → 1 | 135,6/144,2 → 140,1/147,3   |

Cada clic de detalle necesitó un RSC de navegación antes y después. Cada precarga eliminada ahorró un viaje a Auth y uno de aceptación en las medianas, sin cambio en lecturas del perfil. El beneficio demostrado es la reducción de trabajo especulativo. Con cinco muestras, el p95 es el máximo observado; los tiempos de apertura de detalle son mixtos y no validan una mejora de latencia en producción.

Reproducción: `AUDIT_LIST_PREFETCH=1 AUDIT_BROWSER_ONLY=1 node --experimental-strip-types scripts/performance-audit.mjs` con build de producción y fixture demo en el stack local. El modo `AUDIT_FORMS=1` registra también el primer carácter aceptado en los formularios y la confirmación de creación de una categoría; usa datos locales.

## Evidencia pendiente

Para separar inicialización, ejecución, Auth, PostgREST y SQL en producción hacen falta logs o spans sanitizados correlacionables por hora UTC e ID de Vercel. Ejemplos de correlación: navegación a Obligaciones `iad1::iad1::7jhrj-1797377819519-9adb3bde2fcf`, Ingresos `iad1::iad1::s28ql-1797377853741-8b2192a52355` y primera visita a Nueva cuenta `iad1::iad1::jltsl-1797377889973-49d217be4d27`. Comparar la corrección en remoto requiere un stage autorizado o aprobación de despliegue. Las mutaciones remotas requieren confirmar que el proyecto Supabase de stage es distinto del de producción.

## Instrumentación temporal para stage

Configurar `LUZVERDE_PERFORMANCE_LOGS=1` en el entorno de stage, solo durante la ventana de medición. Por defecto está apagada. En las rutas instrumentadas, el proxy crea un UUID nuevo, sobrescribe cualquier valor recibido del cliente y lo propaga al render. La respuesta incluye `x-luzverde-performance-id` para asociar DevTools o Playwright con los logs. El UUID no representa una sesión ni se usa para tomar decisiones de autorización.

1. Capturar una visita inicial y varias repetidas a Dashboard, Obligaciones e Ingresos, y al menos una apertura de cada formulario desde «Anotar». Registrar hora UTC, `x-vercel-id`, `x-luzverde-performance-id`, TTFB y tiempo hasta que el campo acepte escritura. Conservar solo metadatos; no exportar HAR con cabeceras completas o cuerpos.
2. Filtrar logs por `event=luzverde.performance` y agrupar por `requestId`. `kind` aprovecha las cabeceras visibles al servidor. Next.js 16.5 oculta las cabeceras Flight del proxy y de `headers()`: un RSC o prefetch puede quedar como `other`. La clasificación definitiva se hace en DevTools o Playwright, enlazando por el ID de respuesta: `Next-Action` indica acción, `Next-Router-Prefetch` o `Next-Router-Segment-Prefetch` indican precarga, y `RSC` sin esas señales indica navegación RSC. No se cambió la normalización del proxy para exponer cabeceras internas. Ordenar los spans por `startedAt` (milisegundos Unix); `durationMs` se calcula con reloj monotónico. Los intervalos superpuestos permiten detectar paralelismo. Una repetición de etiqueta indica más de una llamada de ese tipo, pero no prueba parámetros idénticos.
3. `proxy.total` contiene `proxy.identity` y `proxy.legal`; los spans lógicos de render, perfil, categorías y consultas principales incluyen la resolución de la llamada a Supabase. `supabase.headers.*` mide el viaje hasta las cabeceras de una lista explícita de endpoints, incluidos RPC de mutación, y puede estar anidado en esos spans: **no sumar padre e hijo**. No mide el consumo del cuerpo, el render completo, el SQL aislado ni el arranque en frío. `outcome=returned` indica que la llamada resolvió, incluso si devolvió un error de aplicación.
4. Para mutaciones, confirmar antes que stage usa otro proyecto Supabase. Al terminar, desactivar la variable. Si Next emite un nuevo GET por redirección, tendrá otro UUID; relacionarlo por la secuencia del recorrido, no por igualdad de UUID.

Los logs no contienen URLs, consultas, payloads, tokens, cookies, perfiles ni datos financieros. Para investigar arranques en frío y el coste SQL, sigue siendo necesaria la telemetría de Vercel y Supabase de la misma ventana.

Validación local del build con sesión sintética: Nueva cuenta correlacionó proxy, identidad, perfil y las dos lecturas de categorías; en Obligaciones se cruzaron dos precargas y una navegación RSC con los logs del proxy por ID de respuesta. Con la variable apagada no aparecieron la cabecera ni los logs diagnósticos. La suite E2E con la variable encendida terminó con 37 aprobadas, 16 omitidas y ningún fallo.

### Hallazgos de arquitectura a comprobar en stage

- **Perfil:** el encabezado privado y Ajustes consumen datos de perfil. Las páginas de creación y varias de detalle y edición llaman a `requireUser()` solo como comprobación de acceso. `/api/agenda` usa `getSessionUser()` para comprobar presencia. La lectura del perfil es un candidato a separar de identidad para esos consumidores; hay que preservar la diferencia entre una sesión ausente, un fallo de Auth y el rechazo del Data API que hoy puede ocurrir al leer el perfil.
- **Reutilización:** `getSessionUser()` usa `cache()` de React dentro del render. El proxy está en otro límite de ejecución. No se puede sustituir la identidad del render por una cabecera que afirme quién es el usuario ni mover la decisión a un caché compartido. Medir primero cuánto aporta cada verificación y en qué solicitudes aparece.
- **Secuencia:** el proxy verifica identidad antes de aceptación. El render verifica identidad antes de consultar el perfil. Los formularios esperan `requireUser()` antes de categorías; las dos lecturas de categorías ya se lanzan en paralelo. Separar el perfil de las comprobaciones que solo necesitan identidad podría acortar ese camino. Las lecturas financieras que dependen del mantenimiento no deben adelantarse sin verificar su contrato de frescura.
- **Bloqueo inicial:** el conteo de la campana ya tiene su límite `Suspense`. Los formularios reciben categorías en sus props iniciales; diferirlas cambiaría cuándo se puede usar el selector. No se cambió ese comportamiento. Dashboard, Obligaciones e Ingresos necesitan sus datos principales para presentar saldos y listas correctos.
- **RSC repetido:** los formularios son rutas dinámicas, leen sesión y categorías del usuario, y usan el comportamiento predeterminado de App Router para segmentos de página dinámicos. Una visita previa puede dejar el JS caliente sin reutilizar el payload de página en una navegación normal. Las tres repeticiones remotas solicitaron un RSC efectivo y no volvieron a descargar chunks. No se cambió el TTL del router ni se añadió prefetch completo de datos privados.
