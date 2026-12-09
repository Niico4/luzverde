# Decisiones de implementación

Este documento resuelve las ambigüedades detectadas entre los diagramas y la
documentación. Cuando una regla financiera material no estaba definida, se
eligió la opción más conservadora y se documentó aquí en lugar de inventar
beneficios o cargos.

## 1. Liquidación de créditos

- La referencia distingue capital pendiente y total contractual de cuotas
  pendientes y vencidas, incluidos sus intereses programados. Ninguno de los dos
  es el importe de liquidación: el usuario confirma lo efectivamente pagado al
  acreedor. No se calculan descuentos, quitas ni recargos automáticos.
- El pago de liquidación se registra como un único `payment` con `credit_id` y
  sin `installment_id`.
- Las cuotas abiertas pasan a `settled`, sin fechas ni pagos de cuota
  individuales. El calendario y las cuotas previamente pagadas se conservan.
- El crédito pasa a `liquidated` y guarda `settled_at` y `settlement_total`.
- La RPC revalida ambos valores de referencia bajo el bloqueo del crédito y
  deja constancia de los tres importes en el evento de liquidación.

## 2. Pagos de cuotas

- El pago de cuota es siempre por el valor total de la cuota; no se permiten
  abonos parciales a una cuota.
- El orden es cronológico: no se puede pagar la cuota N si queda alguna cuota
  anterior sin pagar o cancelar.
- El pago es inmutable. No existe edición ni eliminación de pagos.
- La fecha de movimiento (`business_date`, calculada en America/Bogota) se
  guarda separada de `recorded_at`/`paid_at` para registrar pagos históricos.
- Altas, pagos, liquidación y reprogramación guardan un recibo por usuario y
  llave. Repetir la misma operación y parámetros normalizados devuelve el mismo
  resultado; cualquier cambio se rechaza. Las altas y reprogramaciones antiguas
  sin recibo rechazan reintentos cuyo contenido original no puede verificarse.

## 3. Cuentas simples

- Se pagan parcial o totalmente; el saldo restante se actualiza con `NUMERIC`.
- Un pago mayor al saldo se rechaza (`PAYMENT_EXCEEDS_REMAINING_BALANCE`).
- Al llegar a cero la cuenta pasa a `paid` y conserva la fecha de movimiento.
- Las cuentas por cobrar generan pagos clasificados como entradas reales por el
  tipo de cuenta; no se duplican como `incomes`.

## 4. Reprogramaciones

- `initial_due_date` es inmutable y conserva la fecha original.
- `due_date` es la fecha efectiva y cambia solo al reprogramar, incluso si la
  nueva fecha futura es anterior al vencimiento original.
- Cada reprogramación crea un registro en `rescheduling_records` con fecha
  anterior, fecha nueva, estado anterior, motivo y `request_id` idempotente.
- La cuenta pasa a `rescheduled`. Si la nueva fecha vence, la automatización
  puede marcarla `overdue`; reprogramar de nuevo sigue permitido.
- No se permite reprogramar una cuenta pagada ni usar una fecha pasada o igual
  a la fecha efectiva actual.

## 5. Ingresos y recurrencia

- Un ingreso puede registrarse como ya recibido solo si su fecha es hoy o
  anterior.
- `receive_income` aplica la misma regla en el servidor; no depende de la UI.
- Las series recurrentes generan ocurrencias futuras mediante
  `generate_recurring_incomes` con un horizonte máximo de 90 días.
- `SEMIMONTHLY` significa día 15 y último día del mes calendario, no intervalos
  de 14 días.
- Terminar una serie conserva la raíz como movimiento independiente y conserva
  los cobros históricos; elimina las ocurrencias futuras pendientes y no
  promueve los hijos conservados a nuevas series.
- Terminar una serie y eliminar un ingreso son operaciones distintas. Una raíz
  ya terminada puede eliminarse después como ingreso individual, con confirmación
  si fue recibida y sin afectar las otras ocurrencias.
- Una serie mensual conserva el día contractual original. Si no existe en un
  mes, usa el último día de ese mes y retoma el original al mes siguiente.
  El ancla contractual, el periodo generado y la fecha prevista editable son
  datos separados. Editar la raíz o una ocurrencia no mueve el cursor.
- Editar un ingreso recibido conserva su fecha real de recepción. Las
  correcciones de importe o fecha prevista registran los valores anteriores.

## 6. Fechas y zona horaria

- La fecha de negocio se calcula en `America/Bogota`.
- Las fechas financieras son `date` (sin hora); los timestamps solo registran
  cuándo se capturó el dato.
- Las comparaciones de vencimiento usan fechas ISO (`YYYY-MM-DD`).

## 7. Dinero y redondeo

- Los importes persistidos usan `NUMERIC(14,2)`. La RPC rechaza importes no
  finitos o con más de dos decimales antes de calcular o comparar saldos.
- Los importes viajan como texto decimal y se agregan con Decimal. La
  confirmación de un pago o cobro propone el saldo exacto, incluidos los centavos.
- Los campos de importe aceptan dígitos sin agrupación de miles y hasta dos
  decimales con punto o coma. La presentación puede agrupar miles; el valor
  canónico usa punto decimal.
- El plan de amortización se redondea a centavos por cuota.
- La última cuota ajusta la diferencia de redondeo para que el capital
  amortizado sea exactamente el principal.
- No se admiten cuotas de valor cero ni planes que agotan el capital antes de
  la última cuota. La tasa se expresa como porcentaje de hasta seis decimales,
  sin separador de miles. `EA` se convierte a mensual; `PERIODIC` es mensual.
- `build_amortization_plan` de SQL es la única fuente del cálculo, también
  para la previsualización.

## 8. Métricas

- “Disponible hoy” es entradas reales (ingresos recibidos más cobros) menos
  egresos reales, por fecha de movimiento. “Ingresos recibidos” solo incluye
  el módulo de ingresos; “Entradas” incluye también los cobros.
- “Proyección del mes” suma ingresos esperados y cuentas por cobrar pendientes
  del mes y resta cuotas y cuentas por pagar pendientes del mismo mes.
- Las cuentas por cobrar pendientes se muestran aparte y no se suman al dinero
  disponible.
- Las métricas se calculan con Decimal sobre una única instantánea de lectura
  bajo RLS, sin depender del límite de filas ni de páginas del cliente.

## 9. Seguridad y persistencia

- Supabase Auth es la única fuente de identidad; no se almacenan contraseñas ni
  duplicados de `auth_info`.
- Los grants de `authenticated` son solo `SELECT`; las mutaciones se exponen por
  RPCs `SECURITY DEFINER` que validan `auth.uid()` y la propiedad del registro.
- Las operaciones con llave bloquean primero el recibo lógico y luego la
  entidad. En créditos, pago y liquidación bloquean crédito antes que cuotas.
- Registrar una suscripción push existente no puede cambiar su propietario.
- El service worker solo cachea shell público; nunca respuestas financieras,
  HTML autenticado ni llamadas API.
- No se permiten escrituras financieras offline.

La migración de cierre valida las cinco restricciones monetarias sobre el
histórico. Si encuentra una infracción, se detiene para permitir una conciliación
explícita. La validación no reescribe pagos ni ajusta saldos por inferencia.
