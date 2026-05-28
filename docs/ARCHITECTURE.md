# ARCHITECTURE

## System Overview

El sistema es una aplicación de finanzas personales orientada a organizar, controlar y proyectar obligaciones financieras e ingresos de usuarios individuales.

La arquitectura lógica se organiza alrededor de dominios funcionales claros:

- Autenticación y usuarios.
- Créditos y cuotas.
- Cuentas simples.
- Pagos.
- Ingresos.
- Categorías.
- Notificaciones.
- Métricas financieras.
- Procesos automáticos.

El sistema debe mantener una separación clara entre responsabilidades funcionales, preservar la trazabilidad financiera y garantizar consistencia entre estados, pagos, obligaciones, ingresos y métricas.

Este documento describe la estructura lógica del sistema, sus módulos principales, sus relaciones internas y los flujos funcionales más importantes, sin asumir tecnologías, infraestructura o detalles de implementación.

---

## Architectural Goals

1. Mantener una arquitectura modular basada en dominios funcionales.

2. Separar claramente las responsabilidades de cada módulo.

3. Preservar la consistencia financiera en todas las operaciones críticas.

4. Mantener trazabilidad histórica de pagos, vencimientos, liquidaciones y cambios relevantes.

5. Evitar duplicidad en pagos, ingresos recurrentes y notificaciones automáticas.

6. Diferenciar explícitamente entre flujo financiero real y flujo financiero proyectado.

7. Facilitar evolución futura sin romper las reglas del dominio.

8. Permitir que cualquier AI tool, agente o desarrollador entienda rápidamente los límites del sistema.

9. Evitar dependencias innecesarias entre módulos.

10. Mantener la lógica financiera centralizada conceptualmente para reducir inconsistencias.

---

## Core System Structure

El sistema se entiende como una aplicación modular con una capa funcional que coordina acciones del usuario, reglas de negocio, entidades de dominio y procesos automáticos.

La estructura conceptual puede entenderse en cuatro grandes áreas:

| Área                       | Propósito                                                                             |
| -------------------------- | ------------------------------------------------------------------------------------- |
| Identidad y acceso         | Gestionar usuarios, autenticación, sesiones y métodos externos de acceso.             |
| Gestión financiera         | Gestionar créditos, cuotas, cuentas simples, pagos e ingresos.                        |
| Organización y experiencia | Gestionar categorías, preferencias, notificaciones y visualización funcional.         |
| Automatización y métricas  | Ejecutar procesos recurrentes, actualizar estados y calcular indicadores financieros. |

La arquitectura debe permitir que los módulos colaboren sin mezclar responsabilidades. Por ejemplo, el módulo de pagos registra eventos financieros, pero no debe reemplazar las reglas propias de créditos o cuentas simples; cada obligación conserva sus reglas de estado y validación.

---

## Main Modules

## Module Responsibilities

### 1. User & Authentication Module

Responsabilidades principales:

1. Registrar usuarios con email y contraseña.

2. Permitir inicio de sesión con email y contraseña.

3. Permitir autenticación mediante proveedores externos.

4. Permitir cierre de sesión.

5. Gestionar recuperación de contraseña.

6. Permitir vinculación de métodos de autenticación.

7. Garantizar que la identidad del usuario sea única y consistente.

8. Asegurar que cada usuario acceda solo a sus propios datos.

Entidades relacionadas:

- Usuario.
- Información de autenticación.
- Métodos de autenticación vinculados.

Límites del módulo:

- No gestiona información financiera.
- No calcula métricas.
- No administra obligaciones.
- Solo provee identidad, acceso y propiedad de datos.

---

### 2. Credit & Installment Module

Responsabilidades principales:

1. Crear créditos con condiciones financieras.

2. Calcular el plan de amortización de cuota fija.

3. Generar todas las cuotas desde la creación del crédito.

4. Consultar créditos y detalle de cuotas.

5. Validar pagos de cuotas.

6. Asegurar pago cronológico de cuotas.

7. Actualizar estados de cuotas.

8. Actualizar el estado del crédito cuando corresponda.

9. Gestionar liquidación anticipada.

10. Bloquear edición o eliminación cuando existe historial de pagos.

Entidades relacionadas:

- Crédito.
- Cuota.
- Pago.
- Categoría.
- Usuario.

Límites del módulo:

- No debe enviar notificaciones directamente.
- No debe gestionar ingresos.
- No debe resolver autenticación.
- No debe exponer cálculos financieros inconsistentes con pagos o cuotas.

---

### 3. Simple Account Module

Responsabilidades principales:

1. Crear cuentas simples por pagar o por cobrar.

2. Consultar cuentas simples y su detalle.

3. Registrar pagos parciales o totales.

4. Mantener saldo pendiente.

5. Reprogramar fechas sin perder la fecha original.

6. Actualizar estado según saldo o vencimiento.

7. Bloquear edición o eliminación cuando existe historial de pagos.

Entidades relacionadas:

- Cuenta simple.
- Pago.
- Registro de reprogramación.
- Categoría.
- Usuario.

Límites del módulo:

- No maneja cuotas.
- No usa amortización.
- No debe permitir pagos mayores al saldo pendiente.
- No debe modificar la fecha original al reprogramar.

---

### 4. Payment Module

Responsabilidades principales:

1. Registrar pagos asociados a cuotas o cuentas simples.

2. Asignar automáticamente la fecha real de pago.

3. Preservar pagos como registros históricos inmutables.

4. Evitar edición y eliminación de pagos.

5. Servir como fuente confiable para egresos reales.

6. Coordinar la actualización de la obligación relacionada.

Entidades relacionadas:

- Pago.
- Cuota.
- Cuenta simple.
- Usuario.

Límites del módulo:

- No decide por sí solo si una cuota es pagable; esa validación pertenece al dominio de créditos.
- No decide por sí solo si una cuenta simple es pagable; esa validación pertenece al dominio de cuentas simples.
- No calcula ingresos.
- No modifica pagos históricos.

---

### 5. Income Module

Responsabilidades principales:

1. Registrar ingresos únicos o recurrentes.

2. Diferenciar ingresos pendientes y recibidos.

3. Marcar ingresos pendientes como recibidos.

4. Generar ingresos recurrentes futuros.

5. Editar ingresos manteniendo consistencia de métricas.

6. Eliminar ingresos manteniendo consistencia de métricas.

7. Proveer información para saldo disponible y proyección financiera.

Entidades relacionadas:

- Ingreso.
- Categoría.
- Usuario.

Límites del módulo:

- No administra obligaciones.
- No registra pagos.
- No genera egresos.
- No debe duplicar ingresos recurrentes para el mismo periodo.

---

### 6. Category Module

Responsabilidades principales:

1. Exponer categorías predeterminadas del sistema.

2. Permitir creación de categorías personalizadas.

3. Permitir edición de categorías personalizadas.

4. Permitir eliminación de categorías personalizadas no usadas.

5. Permitir ocultar categorías predeterminadas por usuario.

6. Garantizar unicidad de categorías por usuario y tipo de entidad.

7. Separar categorías por tipo de entidad financiera.

Entidades relacionadas:

- Categoría.
- Categoría oculta.
- Usuario.
- Créditos.
- Cuentas simples.
- Ingresos.

Límites del módulo:

- No calcula métricas.
- No registra pagos.
- No elimina categorías en uso.
- No elimina categorías predeterminadas.

---

### 7. Notification Module

Responsabilidades principales:

1. Generar notificaciones por vencimientos próximos o vencidos.

2. Crear notificaciones in-app.

3. Enviar notificaciones por canales habilitados.

4. Permitir visualización de notificaciones.

5. Permitir marcar notificaciones como leídas.

6. Gestionar preferencias de notificación.

7. Evitar notificaciones duplicadas.

8. Agrupar notificaciones similares cuando aplique.

Entidades relacionadas:

- Notificación.
- Preferencias de notificación.
- Usuario.
- Obligaciones financieras.
- Créditos, cuotas y cuentas simples.

Límites del módulo:

- No decide estados financieros.
- No crea pagos.
- No modifica saldos.
- No debe notificar obligaciones ya pagadas.

---

### 8. Metrics & Dashboard Module

Responsabilidades principales:

1. Calcular resumen financiero general.

2. Calcular total pagado.

3. Calcular total pendiente.

4. Calcular total overdue.

5. Calcular cuotas pendientes.

6. Calcular saldo disponible real.

7. Calcular saldo disponible proyectado.

8. Mostrar obligaciones próximas a vencer.

9. Mostrar obligaciones vencidas.

10. Proveer información agregada para dashboard.

Entidades relacionadas:

- Pagos.
- Créditos.
- Cuotas.
- Cuentas simples.
- Ingresos.
- Usuario.

Límites del módulo:

- No modifica pagos.
- No cambia estados.
- No crea obligaciones.
- No debe hacer doble conteo entre pagos realizados y obligaciones pendientes.

---

### 9. Automation Module

Responsabilidades principales:

1. Ejecutar evaluación automática de vencimientos.

2. Actualizar cuotas vencidas.

3. Actualizar cuentas simples vencidas.

4. Generar ingresos recurrentes.

5. Generar notificaciones automáticas.

6. Evitar duplicados en procesos recurrentes.

7. Registrar fallos internos para reintento o diagnóstico.

Entidades relacionadas:

- Cuotas.
- Cuentas simples.
- Ingresos.
- Notificaciones.
- Preferencias de usuario.

Límites del módulo:

- No reemplaza reglas de negocio de cada dominio.
- No debe crear duplicados si se reintenta.
- No debe alterar obligaciones pagadas.
- No debe generar notificaciones para obligaciones cerradas.

---

## Module Interactions

| Módulo origen        | Módulo destino                   | Motivo de interacción                                 |
| -------------------- | -------------------------------- | ----------------------------------------------------- |
| Authentication       | Todos los módulos                | Proveer identidad del usuario y aislamiento de datos. |
| Credit & Installment | Payment                          | Registrar pagos de cuotas.                            |
| Simple Account       | Payment                          | Registrar pagos parciales o totales.                  |
| Payment              | Metrics                          | Alimentar egresos reales.                             |
| Income               | Metrics                          | Alimentar ingresos reales y proyectados.              |
| Credit & Installment | Metrics                          | Proveer saldos, cuotas pendientes y progreso.         |
| Simple Account       | Metrics                          | Proveer saldos pendientes y vencidos.                 |
| Category             | Credit / Simple Account / Income | Clasificar entidades financieras.                     |
| Automation           | Credit & Installment             | Actualizar cuotas vencidas y completar créditos.      |
| Automation           | Simple Account                   | Actualizar cuentas vencidas.                          |
| Automation           | Income                           | Generar ingresos recurrentes.                         |
| Automation           | Notification                     | Generar recordatorios automáticos.                    |
| Notification         | User Preferences                 | Respetar canales habilitados.                         |

---

## Core Domain Entities & Concepts

### Usuario

Representa a la persona que administra su información financiera. Todas las entidades principales están asociadas a un usuario.

### Información de Autenticación

Representa métodos de acceso vinculados al usuario, incluyendo autenticación local y proveedores externos.

### Crédito

Representa una obligación periódica con monto, tasa, plazo, cuotas y estado.

### Cuota

Representa una unidad de pago dentro de un crédito. Tiene valor, fecha de vencimiento, componentes financieros y estado.

### Cuenta Simple

Representa una obligación directa por pagar o por cobrar. No tiene cuotas y permite pagos parciales.

### Reprogramación

Representa el cambio de fecha de una cuenta simple sin perder la fecha original.

### Pago

Representa un evento financiero histórico e inmutable asociado a una cuota o cuenta simple.

### Ingreso

Representa dinero recibido o esperado. Puede ser único o recurrente.

### Categoría

Clasifica créditos, cuentas simples e ingresos. Puede ser predeterminada o personalizada.

### Categoría Oculta

Representa la decisión de un usuario de ocultar una categoría predeterminada.

### Notificación

Representa un recordatorio o aviso relacionado con obligaciones financieras.

### Preferencias de Notificación

Representan los canales habilitados por un usuario para recibir notificaciones.

### Métrica Financiera

Representa un cálculo derivado de pagos, ingresos y obligaciones.

---

## Main System Flows

## 1. Registro con Email y Contraseña

Flujo conceptual:

1. El usuario ingresa email y contraseña.

2. El sistema valida formato de email.

3. El sistema valida seguridad de contraseña.

4. El sistema verifica si el email ya existe.

5. Si el email no existe:
   - Crea el usuario.
   - Crea la información de autenticación.
   - Inicia sesión.

6. Si el email ya existe:
   - Rechaza el registro.
   - Muestra error controlado.

Consideraciones:

- El email debe ser único.
- La contraseña no debe almacenarse en texto plano.
- El usuario queda autenticado después del registro exitoso.

Related diagrams:

- `diagrams/sequence/register-with-email-and-password.drawio`
- `diagrams/activity/auth.drawio`

---

## 2. Inicio de Sesión con Email

Flujo conceptual:

1. El usuario ingresa email y contraseña.

2. El sistema valida las credenciales.

3. Si las credenciales son válidas:
   - Crea sesión.
   - Permite acceso al sistema.

4. Si las credenciales son inválidas:
   - Rechaza el acceso.
   - Muestra error genérico.

Consideraciones:

- El sistema no debe revelar si falló el email o la contraseña.
- La sesión pertenece al usuario autenticado.

Related diagrams:

- `diagrams/sequence/login-with-email.drawio`
- `diagrams/activity/auth.drawio`

---

## 3. Inicio o Registro con OAuth

Flujo conceptual:

1. El usuario selecciona continuar con proveedor externo.

2. El sistema redirige al proveedor.

3. El proveedor retorna una identidad válida.

4. El sistema busca un usuario asociado a esa identidad.

5. Si el usuario existe:
   - Inicia sesión.

6. Si el usuario no existe:
   - Crea el usuario con la identidad externa.
   - Inicia sesión.

Consideraciones:

- La identidad externa debe ser única.
- Una identidad externa no puede pertenecer a múltiples usuarios.
- Deben manejarse escenarios de email oculto cuando aplique.

Related diagrams:

- `diagrams/sequence/login-or-register-with-oauth.drawio`
- `diagrams/activity/auth.drawio`

---

## 4. Crear Crédito

Flujo conceptual:

1. El usuario ingresa datos del crédito.

2. El sistema valida los datos.

3. El sistema calcula el plan de amortización.

4. El sistema genera el crédito en estado `active`.

5. El sistema genera todas las cuotas en estado `pending`.

6. El sistema confirma la creación del crédito.

Consideraciones:

- Las cuotas se generan desde el inicio.
- El plan debe ser consistente.
- El saldo final debe ser cero.
- Si el cálculo falla, el crédito no debe crearse parcialmente.

Related diagrams:

- `diagrams/sequence/create-credit.drawio`
- `diagrams/activity/create-credit.drawio`

---

## 5. Pagar Cuota de Crédito

Flujo conceptual:

1. El usuario selecciona una cuota.

2. El sistema valida que la cuota esté en estado pagable.

3. El sistema valida que las cuotas anteriores estén pagadas.

4. El usuario registra el monto de pago.

5. El sistema valida que el monto sea exactamente igual al valor de la cuota.

6. El sistema registra el pago.

7. El sistema actualiza la cuota:
   - `paid` si se paga dentro de fecha.
   - `paid late` si se paga después del vencimiento.

8. El sistema recalcula el estado del crédito.

9. Si todas las cuotas están pagadas, el crédito cambia a `completed`.

10. Si aún existen cuotas pendientes, el crédito permanece `active`.

Consideraciones:

- No existen pagos parciales en cuotas.
- El pago debe ser cronológico.
- El pago es inmutable.
- La fecha real de pago se registra automáticamente.

Related diagrams:

- `diagrams/sequence/pay-installment.drawio`
- `diagrams/activity/credit-installment-payment.drawio`

---

## 6. Liquidar Crédito

Flujo conceptual:

1. El usuario selecciona liquidar crédito.

2. El sistema valida que el crédito esté activo.

3. El sistema calcula el saldo restante.

4. El sistema muestra el valor de liquidación.

5. El usuario confirma la acción.

6. El sistema registra un pago único de liquidación.

7. El sistema actualiza las cuotas pendientes o vencidas según corresponda.

8. El sistema actualiza el estado final del crédito.

9. El sistema recalcula métricas.

10. El sistema confirma la liquidación.

Consideraciones:

- La liquidación debe preservar trazabilidad.
- El crédito no debe quedar en estado inconsistente.
- El comportamiento exacto de estado final requiere alineación definitiva entre documentación funcional y reglas de negocio.

Related diagrams:

- `diagrams/sequence/credit-settlement.drawio`
- `diagrams/activity/credit-settlement.drawio`

---

## 7. Crear Cuenta Simple

Flujo conceptual:

1. El usuario ingresa información de la cuenta simple.

2. El sistema valida datos.

3. El sistema crea la cuenta en estado `pending`.

4. El saldo pendiente inicia igual al monto total.

5. El sistema confirma la creación.

Consideraciones:

- La cuenta simple no tiene cuotas.
- El tipo por pagar o por cobrar es obligatorio.
- La cuenta puede permitir pagos parciales.

Related diagrams:

- `diagrams/sequence/create-simple-account.drawio`
- `diagrams/activity/simple-account.drawio`

---

## 8. Pagar Cuenta Simple

Flujo conceptual:

1. El usuario selecciona una cuenta simple.

2. El sistema valida que la cuenta pueda recibir pagos.

3. El usuario ingresa monto.

4. El sistema valida que el monto no exceda el saldo pendiente.

5. El sistema registra el pago.

6. El sistema actualiza el saldo pendiente.

7. Si el saldo queda en cero:
   - La cuenta cambia a `paid`.

8. Si el saldo sigue siendo mayor a cero:
   - La cuenta conserva su estado activo correspondiente.

9. El sistema recalcula métricas.

Consideraciones:

- Se permiten pagos parciales.
- No se permite pagar una cuenta ya pagada.
- No se permite pagar más que el saldo pendiente.

Related diagrams:

- `diagrams/sequence/pay-simple-account.drawio`
- `diagrams/activity/simple-account.drawio`

---

## 9. Reprogramar Cuenta Simple

Flujo conceptual:

1. El usuario selecciona una cuenta simple.

2. El usuario ingresa nueva fecha de pago.

3. El sistema valida que la cuenta sea reprogramable.

4. El sistema preserva la fecha original.

5. El sistema guarda la nueva fecha.

6. El sistema cambia el estado a `rescheduled`.

7. El sistema confirma la reprogramación.

Consideraciones:

- No se debe perder la fecha original.
- Una cuenta pagada no debe reprogramarse.
- La reprogramación afecta el seguimiento futuro de la cuenta.

Related diagrams:

- `diagrams/sequence/reschedule-simple-account.drawio`
- `diagrams/activity/simple-account.drawio`

---

## 10. Crear Ingreso

Flujo conceptual:

1. El usuario ingresa información del ingreso.

2. El sistema valida los datos.

3. Si la fecha del ingreso es futura:
   - El ingreso se registra como `pending`.

4. Si la fecha es actual o pasada:
   - El ingreso puede registrarse como `received` según confirmación o flujo definido.

5. El sistema confirma la creación.

Consideraciones:

- El monto debe ser mayor a cero.
- Si el ingreso es recurrente, debe tener frecuencia.
- Los ingresos afectan métricas y proyección.

Related diagrams:

- `diagrams/sequence/create-income.drawio`
- `diagrams/activity/income.drawio`

---

## 11. Generar Ingresos Recurrentes

Flujo conceptual:

1. Un proceso automático obtiene ingresos recurrentes activos.

2. Para cada ingreso recurrente:
   - Calcula la siguiente fecha.
   - Verifica si ya existe un ingreso para esa fecha o periodo.

3. Si no existe:
   - Crea un nuevo ingreso en estado `pending`.

4. Si ya existe:
   - Omite la creación para evitar duplicado.

5. El proceso finaliza con ingresos actualizados.

Consideraciones:

- Cada instancia generada es independiente.
- La generación debe ser idempotente.
- No deben duplicarse ingresos por reintentos.

Related diagrams:

- `diagrams/sequence/automatic-income-generation.drawio`

---

## 12. Generar y Enviar Notificaciones

Flujo conceptual:

1. Un proceso automático obtiene obligaciones próximas a vencer o vencidas.

2. Para cada obligación:
   - Determina el tipo de evento de notificación.
   - Verifica si ya existe una notificación para ese evento.

3. Si no existe:
   - Crea una notificación.

4. Si ya existe:
   - Omite la creación.

5. El sistema obtiene notificaciones pendientes de envío.

6. El sistema consulta preferencias del usuario.

7. El sistema envía por los canales habilitados.

8. Si falla un canal:
   - Los demás canales disponibles deben intentarse.

Consideraciones:

- No se deben generar duplicados.
- No se debe notificar obligaciones pagadas.
- Las notificaciones pueden agruparse.
- Las preferencias pertenecen al usuario.

Related diagrams:

- `diagrams/sequence/notifications.drawio`

---

## 13. Procesos Automáticos Generales

Flujo conceptual:

1. El proceso automático se activa.

2. Obtiene la fecha actual del sistema.

3. Evalúa cuotas pendientes.

4. Evalúa cuentas simples pendientes.

5. Actualiza estados vencidos cuando corresponda.

6. Evalúa ingresos recurrentes activos.

7. Genera ingresos pendientes cuando corresponda.

8. Evalúa notificaciones pendientes.

9. Genera o agrupa notificaciones.

10. Envía notificaciones por canales disponibles.

11. Registra ejecución o error.

Consideraciones:

- Los procesos deben poder reintentarse sin duplicar datos.
- Los procesos no deben modificar obligaciones cerradas o pagadas.
- Los fallos deben registrarse para diagnóstico.

Related diagrams:

- `diagrams/activity/automated-jobs.drawio`

---

## State & Lifecycle Considerations

## Credit Lifecycle

Estados relevantes:

- `active`
- `completed`
- `liquidated`

Ciclo conceptual:

1. El crédito se crea como `active`.

2. Mientras existan cuotas pendientes o vencidas, permanece activo.

3. Cuando todas las cuotas se pagan, cambia a `completed`.

4. Si se liquida anticipadamente, pasa a un estado final cerrado.

5. Después de completado o liquidado, no puede editarse ni eliminarse.

Pendiente de definición:

- Existe una diferencia documental sobre el estado final exacto de una liquidación anticipada:
  - Algunas reglas indican estado `liquidated`.
  - Algunos flujos indican actualización a `completed`.
- La arquitectura debe permitir representar liquidación anticipada sin perder trazabilidad, pero el estado final definitivo debe ser alineado.

Related diagrams:

- `diagrams/state/credit.md`

---

## Installment Lifecycle

Estados relevantes:

- `pending`
- `overdue`
- `paid`
- `paid late`
- `cancelled`

Ciclo conceptual:

1. Toda cuota nace como `pending`.

2. Si vence sin pago, cambia a `overdue`.

3. Si se paga a tiempo, cambia a `paid`.

4. Si se paga vencida, cambia a `paid late`.

5. Si se cancela por liquidación u otra regla válida, puede quedar en `cancelled`.

6. Las cuotas pagadas o canceladas no deben volver a estados activos.

Pendiente de definición:

- En liquidación anticipada, existe diferencia documental sobre si cuotas futuras deben:
  - Pasar a `cancelled`.
  - Pasar a `paid`.
- Esta decisión debe definirse de forma única para evitar inconsistencias en métricas.

Related diagrams:

- `diagrams/state/installment.md`

---

## Simple Account Lifecycle

Estados relevantes:

- `pending`
- `overdue`
- `rescheduled`
- `paid`

Ciclo conceptual:

1. La cuenta simple nace como `pending`.

2. Si vence sin pago total, puede pasar a `overdue`.

3. Si se reprograma, pasa a `rescheduled`.

4. Si su saldo llega a cero, pasa a `paid`.

5. Una cuenta pagada no puede recibir nuevos pagos.

6. Una cuenta con pagos no puede editarse ni eliminarse.

Related diagrams:

- `diagrams/state/simple-account.md`

---

## Income Lifecycle

Estados relevantes:

- `pending`
- `received`

Ciclo conceptual:

1. Un ingreso futuro inicia como `pending`.

2. Un ingreso pendiente puede marcarse como `received`.

3. Un ingreso recibido afecta el flujo real.

4. Un ingreso pendiente afecta solo el flujo proyectado cuando está dentro del periodo evaluado.

5. Los ingresos recurrentes generan nuevas instancias independientes.

Related diagrams:

- `diagrams/state/income.md`

---

## Notification Lifecycle

Estados relevantes:

- `unread`
- `read`

Ciclo conceptual:

1. Una notificación se crea como no leída.

2. El usuario puede verla.

3. El usuario puede marcarla como leída.

4. El estado de lectura debe persistir.

5. No deben existir notificaciones duplicadas para el mismo evento.

Related diagrams:

- `diagrams/sequence/notifications.drawio`
- `diagrams/use-cases/notifications.drawio`

---

## Data Flow Overview

## Conceptual Data Flow

1. El usuario se autentica.

2. El sistema asocia toda operación al usuario autenticado.

3. El usuario crea o modifica entidades financieras.

4. Cada módulo valida sus propias reglas de negocio.

5. Las operaciones críticas actualizan entidades relacionadas de forma consistente.

6. Los pagos alimentan egresos reales.

7. Los ingresos recibidos alimentan disponibilidad real.

8. Los ingresos pendientes y obligaciones pendientes alimentan proyección.

9. Los procesos automáticos actualizan estados derivados del tiempo.

10. Las notificaciones se generan a partir de vencimientos y preferencias.

11. Las métricas consultan datos financieros consistentes para producir resúmenes.

---

## Financial Data Flow

| Fuente                              | Impacta                              | Tipo de flujo     |
| ----------------------------------- | ------------------------------------ | ----------------- |
| Pagos registrados                   | Total pagado, saldo real, historial  | Real              |
| Ingresos `received`                 | Saldo disponible real                | Real              |
| Ingresos `pending`                  | Saldo proyectado                     | Proyectado        |
| Cuotas `pending` / `overdue`        | Total pendiente, proyección          | Proyectado        |
| Cuentas simples con saldo pendiente | Total pendiente, proyección          | Proyectado        |
| Obligaciones `overdue`              | Total vencido, alertas               | Riesgo / atención |
| Categorías                          | Organización y consulta              | Clasificación     |
| Notificaciones                      | Recordatorios y acciones del usuario | Comunicación      |

---

## Ownership and Access Flow

1. Cada entidad financiera pertenece a un usuario.

2. Toda consulta debe filtrar conceptualmente por usuario propietario.

3. Toda modificación debe validar propiedad.

4. Toda notificación pertenece a un usuario.

5. Toda categoría personalizada pertenece a un usuario.

6. Las categorías predeterminadas son globales, pero su ocultamiento es por usuario.

---

## Architectural Principles

1. **Separación por dominio funcional**

   Cada módulo debe encapsular las reglas de negocio de su dominio.

2. **Consistencia antes que conveniencia**

   Las operaciones financieras deben evitar resultados parciales o ambiguos.

3. **Trazabilidad histórica**

   Los pagos y eventos financieros relevantes deben conservarse.

4. **Inmutabilidad de pagos**

   Los pagos registrados no deben editarse ni eliminarse.

5. **Idempotencia en procesos automáticos**

   Reintentos de jobs no deben duplicar ingresos, pagos ni notificaciones.

6. **Aislamiento por usuario**

   Ningún dato financiero debe cruzar límites entre usuarios.

7. **Estados explícitos**

   Los estados financieros deben ser claros y consistentes.

8. **Flujo real vs flujo proyectado**

   La arquitectura debe mantener separados los cálculos reales y proyectados.

9. **Cálculos determinísticos**

   Las métricas deben producir el mismo resultado ante los mismos datos y fecha del sistema.

10. **Módulos colaborativos, no acoplados**

Los módulos pueden interactuar, pero no deben invadir responsabilidades internas de otros módulos.

11. **Diseño AI-first**

La documentación y organización funcional deben ser suficientemente claras para que agentes AI puedan entender, extender y validar el sistema sin depender de contexto implícito.

---

## Boundaries & Separation of Concerns

## Authentication Boundary

Incluye:

- Registro.
- Inicio de sesión.
- Cierre de sesión.
- Recuperación de contraseña.
- Identidades externas.
- Vinculación de métodos.

No incluye:

- Cálculos financieros.
- Pagos.
- Métricas.
- Notificaciones de obligaciones.

---

## Credit Boundary

Incluye:

- Creación de créditos.
- Plan de amortización.
- Cuotas.
- Pago cronológico.
- Liquidación.
- Estado del crédito.

No incluye:

- Cuentas simples.
- Ingresos.
- Preferencias de notificación.
- Autenticación.

---

## Simple Account Boundary

Incluye:

- Cuentas por pagar.
- Cuentas por cobrar.
- Saldos pendientes.
- Pagos parciales.
- Reprogramación.

No incluye:

- Cuotas.
- Amortización.
- Liquidación de créditos.

---

## Payment Boundary

Incluye:

- Registro histórico de pagos.
- Fecha real de pago.
- Inmutabilidad.
- Asociación con obligaciones.

No incluye:

- Decidir reglas completas de cada obligación.
- Crear ingresos.
- Generar notificaciones.

---

## Income Boundary

Incluye:

- Ingresos únicos.
- Ingresos recurrentes.
- Estado pendiente o recibido.
- Generación futura.

No incluye:

- Pagos de obligaciones.
- Estados de créditos.
- Estados de cuentas simples.

---

## Notification Boundary

Incluye:

- Generación de recordatorios.
- Preferencias de canales.
- Notificaciones in-app.
- Lectura/no lectura.
- Agrupación.

No incluye:

- Modificar saldos.
- Registrar pagos.
- Crear ingresos.

---

## Metrics Boundary

Incluye:

- Cálculos derivados.
- Dashboard.
- Resumen financiero.
- Saldos reales y proyectados.

No incluye:

- Mutar entidades financieras.
- Registrar eventos financieros.
- Ejecutar procesos automáticos.

---

## Automation Boundary

Incluye:

- Evaluación de vencimientos.
- Generación recurrente de ingresos.
- Generación automática de notificaciones.
- Reintentos seguros.

No incluye:

- Reemplazar validaciones de dominio.
- Crear acciones no definidas por reglas de negocio.
- Alterar entidades cerradas sin regla explícita.

---

## Scalability & Maintainability Considerations

1. Los módulos deben poder evolucionar de forma independiente mientras respeten las reglas de dominio.

2. Las reglas financieras críticas deben mantenerse centralizadas conceptualmente.

3. Las entidades deben conservar relaciones claras con el usuario propietario.

4. Las operaciones críticas deben estar diseñadas para evitar inconsistencias.

5. Los procesos automáticos deben ser seguros ante reintentos.

6. Las métricas deben derivarse de fuentes confiables y no de datos duplicados innecesariamente.

7. La separación entre flujo real y flujo proyectado debe mantenerse en futuras funcionalidades.

8. Las categorías deben permitir personalización sin afectar la base predeterminada del sistema.

9. Las notificaciones deben escalar funcionalmente mediante agrupación y preferencias.

10. La arquitectura debe permitir agregar nuevas entidades financieras en el futuro sin romper los módulos existentes.

11. La documentación debe mantenerse sincronizada con:
    - Contexto del sistema.
    - Reglas de negocio.
    - Requisitos funcionales.
    - Flujos principales.
    - Estados del dominio.

---

## Critical Domain Points

1. El pago de cuotas de crédito es estricto y cronológico.

2. Las cuentas simples permiten pagos parciales.

3. Los pagos son inmutables.

4. Las métricas dependen de pagos, ingresos y obligaciones pendientes.

5. Los ingresos recurrentes deben evitar duplicados.

6. Las notificaciones automáticas deben evitar duplicados.

7. La reprogramación conserva fecha original.

8. La liquidación de crédito debe preservar historial.

9. Las categorías predeterminadas no se eliminan.

10. Las categorías personalizadas no se eliminan si están en uso.

11. Todo dato financiero está aislado por usuario.

12. Los procesos automáticos no deben generar inconsistencias ni duplicados.

---

## Pending Architectural Decisions

1. **Estado final de liquidación anticipada**

   Pendiente definir si un crédito liquidado anticipadamente debe quedar en:
   - `liquidated`, o
   - `completed`.

2. **Estado de cuotas futuras en liquidación**

   Pendiente definir si las cuotas futuras no vencidas en una liquidación deben quedar como:
   - `cancelled`, o
   - `paid`.

3. **Impacto exacto de cuotas canceladas en métricas**

   Existe regla indicando que cuotas canceladas no afectan egresos. Debe alinearse con el flujo de liquidación que registra pago único.

4. **Confirmación de ingresos recibidos en fecha actual o pasada**

   Está definido que puede requerir confirmación del usuario. Debe precisarse cuándo es obligatoria.

5. **Alcance exacto de agrupación de notificaciones**

   Está definido que se agrupan por tipo de evento y rango de tiempo, pero el criterio exacto de agrupación queda pendiente.

6. **Historial detallado de cambios de estado**

   Se requiere trazabilidad, pero el nivel exacto de detalle histórico para cambios de estado queda pendiente de definición.

7. **Periodo evaluado para métricas proyectadas**

   Está definido que los ingresos pendientes aplican dentro del periodo evaluado, pero el periodo por defecto debe definirse funcionalmente.

8. **Comportamiento visual y funcional de categorías ocultas**

   Está definido que el ocultamiento es visual, pero queda pendiente definir si afecta filtros, reportes o únicamente formularios de selección.

---

## Assumptions

1. El sistema es una aplicación de finanzas personales para usuarios individuales.

2. Cada usuario administra únicamente su propia información financiera.

3. El MVP maneja valores monetarios en COP.

4. Las entidades principales están asociadas a un usuario propietario.

5. Las categorías predeterminadas existen como base común del sistema.

6. Las categorías personalizadas son propias de cada usuario.

7. Los créditos siempre generan sus cuotas desde el inicio.

8. Las cuentas simples nunca generan cuotas.

9. Los pagos representan eventos financieros históricos reales.

10. Los pagos no son reversibles dentro del alcance actual documentado.

11. Los ingresos recurrentes se materializan como registros independientes.

12. Los procesos automáticos se ejecutan de forma periódica y deben ser idempotentes.

13. Las métricas se calculan a partir de información financiera persistida y fecha actual del sistema.

14. Las notificaciones dependen de fechas de vencimiento y estado de obligaciones.

15. El sistema debe mantener coherencia con `SYSTEM_CONTEXT.md` y `BUSINESS_RULES.md`.

16. Los aspectos no definidos explícitamente deben tratarse como pendientes de definición, no como decisiones asumidas.
