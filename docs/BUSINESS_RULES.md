## General Business Rules

1. El sistema gestiona información financiera personal de usuarios individuales.

2. Cada usuario administra únicamente su propia información financiera.

3. El sistema soporta tres tipos principales de entidades financieras:
   - Créditos.
   - Cuentas simples.
   - Ingresos.

4. Los créditos son obligaciones financieras periódicas estructuradas en cuotas.

5. Las cuentas simples son obligaciones financieras directas sin cuotas.

6. Las cuentas simples pueden representar:
   - Dinero que el usuario debe pagar.
   - Dinero que el usuario debe cobrar.

7. Los ingresos representan dinero recibido o esperado por el usuario.

8. El sistema debe preservar la consistencia financiera entre obligaciones, pagos, ingresos, notificaciones, categorías y métricas.

9. El historial financiero no debe perderse cuando una entidad ya tiene pagos o cambios de estado relevantes.

10. El sistema debe diferenciar claramente entre:
    - Movimiento financiero real.
    - Movimiento financiero proyectado.

11. Los pagos son la única fuente válida de egresos reales.

12. Los ingresos en estado `received` forman parte del dinero disponible real.

13. Los ingresos en estado `pending` forman parte del dinero proyectado únicamente cuando pertenecen al periodo evaluado.

14. Las obligaciones pendientes afectan la disponibilidad proyectada.

15. El sistema debe evitar doble conteo entre:
    - Pagos ya realizados.
    - Obligaciones aún pendientes.

16. Todas las métricas financieras deben ser determinísticas y reproducibles usando los mismos datos financieros y la fecha actual del sistema.

17. El sistema debe priorizar trazabilidad, claridad y consistencia sobre conveniencia cuando una acción del usuario pueda comprometer la precisión histórica.

---

## User Rules & Permissions

1. Un usuario debe estar autenticado para acceder a información financiera.

2. Un usuario solo puede ver, crear, actualizar o eliminar registros que le pertenecen.

3. Ningún usuario puede acceder a créditos, cuotas, cuentas simples, pagos, ingresos, categorías, notificaciones o métricas de otro usuario.

4. El aislamiento de datos por usuario aplica a todas las entidades financieras y organizacionales.

5. Si un usuario intenta acceder a información que no le pertenece, la operación debe ser rechazada con una respuesta controlada.

6. Un usuario puede registrarse con email y contraseña solo si el email no está registrado previamente.

7. Un usuario puede autenticarse con email y contraseña cuando proporciona credenciales válidas.

8. Los errores de autenticación no deben revelar si el email o la contraseña fueron incorrectos.

9. Un usuario puede autenticarse usando Google.

10. El email retornado por Google se considera la identidad única para ese método de autenticación.

11. Un usuario puede autenticarse usando Apple.

12. Los escenarios de Apple Private Relay o email oculto deben manejarse usando una identidad única válida.

13. Un usuario puede vincular múltiples métodos de autenticación a la misma cuenta.

14. Una misma cuenta externa de autenticación no puede estar vinculada a múltiples usuarios.

15. Un usuario puede cerrar su sesión activa.

16. El cierre de sesión debe invalidar la sesión activa inmediatamente.

17. Un usuario puede recuperar su contraseña mediante un flujo seguro basado en email.

18. Los tokens de recuperación de contraseña deben ser de uso único.

19. Los tokens de recuperación de contraseña deben expirar después de 15 minutos.

20. Un usuario puede configurar sus preferencias de canales de notificación.

21. Las preferencias de notificación aplican únicamente al usuario que las configuró.

---

## Financial / Domain Rules

### Credits

1. Un crédito representa un préstamo u obligación financiera periódica.

2. Un crédito debe incluir las condiciones financieras necesarias para generar su plan de cuotas.

3. Un crédito se crea en estado `active`.

4. Todas las cuotas de un crédito deben generarse al momento de crear el crédito.

5. Hay dos modalidades mensuales. `CALCULATED` genera un plan de amortización
   de cuota fija a partir de capital y tasa. `KNOWN` genera cuotas del mismo
   importe informado, sin deducir capital, tasa ni interés. La modalidad
   no cambia al editar el crédito.

6. Si la tasa del crédito es anual, debe convertirse a la tasa del periodo correspondiente antes de calcular las cuotas.

7. Cada cuota debe incluir:
   - Número de cuota.
   - Fecha de vencimiento.
   - Valor de la cuota.
   - Componentes de capital e interés y saldo de capital restante,
     solo para cuotas calculadas. Para cuotas conocidas los tres son `NULL`.
   - Estado.

8. Las cuotas calculadas deben mantener consistencia entre capital, interés,
   valor de cuota y saldo de capital. Las cuotas conocidas mantienen el
   importe acordado en cada vencimiento y el total se valida antes de guardar.

9. El saldo de capital calculado debe disminuir hasta la última cuota. El
   saldo contractual de cualquiera de las dos modalidades es la suma de las
   cuotas pendientes y vencidas.

10. Después de la última cuota el saldo contractual es cero. En un plan
    calculado el saldo de capital también debe terminar exactamente en cero.

11. El redondeo debe controlarse a nivel de cuota.

12. Cualquier ajuste necesario por redondeo debe aplicarse en la última cuota.

Todos los importes deben ser finitos y representables en centavos antes de
operar. Ninguna cuota puede valer cero. La tasa se ingresa como porcentaje
con hasta seis decimales y sin agrupación de miles.

13. Las cuotas deben pagarse en orden cronológico.

14. Una cuota posterior no puede pagarse si existe una cuota anterior sin pagar.

15. Las cuotas de crédito no permiten pagos parciales.

16. El pago de una cuota debe coincidir exactamente con el valor de la cuota.

17. Una cuota puede pagarse solo si está en estado `pending` u `overdue`.

18. Cuando una cuota pendiente se paga a tiempo, su estado cambia a `paid`.

19. Cuando una cuota vencida se paga tarde, su estado cambia a `paid late`.

20. La fecha real de pago siempre debe registrarse.

Para créditos importados, las cuotas históricas se reconstruyen con el
importe del plan y una sola fecha indicada. No representan comprobantes
individuales ni un historial con las fechas reales de cada pago.

21. La fecha de vencimiento de la cuota debe permanecer inmutable.

22. El progreso de un crédito depende exclusivamente de las cuotas pagadas.

23. Un crédito se completa cuando todas sus cuotas están pagadas.

24. Un crédito con cuotas pagadas no puede editarse.

25. Un crédito con pagos no puede eliminarse.

26. Un crédito sin pagos puede editarse.

27. Editar un crédito sin pagos puede regenerar el plan completo de cuotas.

28. La regeneración del plan de cuotas reemplaza el plan anterior solo cuando no existen pagos.

29. Un crédito sin pagos puede eliminarse.

30. Un crédito con pagos solo puede completarse o liquidarse según el flujo de negocio válido.

31. La liquidación anticipada debe preservar toda la trazabilidad histórica del crédito.

32. La liquidación anticipada representa el cierre de un crédito antes de completar naturalmente su plan de cuotas.

33. La liquidación anticipada debe registrar el evento financiero necesario para cerrar el saldo pendiente.

Distingue capital pendiente (si se conoce), total contractual e importe pagado confirmado.
Solo el último se registra como egreso, en un movimiento único. Las cuotas
pendientes o vencidas quedan `settled` y conservan su calendario, sin
asignarles pagos ni fechas de pago individuales.

34. Las cuotas previamente pagadas deben conservar su información original después de la liquidación.

35. Un crédito liquidado o completado no puede modificarse ni eliminarse.

36. El comportamiento de liquidación debe mantener consistencia entre estado del crédito, estado de cuotas, historial de pagos y métricas.

### Simple Accounts

1. Una cuenta simple representa una deuda directa o una cuenta por cobrar sin cuotas.

2. Una cuenta simple debe tener un tipo:
   - Por pagar.
   - Por cobrar.

3. Una cuenta simple debe tener un monto total.

4. Una cuenta simple debe tener una fecha de vencimiento o fecha esperada de pago/cobro.

5. Una cuenta simple se crea en estado `pending`.

6. Una cuenta simple inicia con saldo pendiente igual a su monto total.

7. Una cuenta simple no tiene cuotas.

8. Las cuentas simples permiten pagos parciales.

9. Cada pago reduce el saldo pendiente.

10. Un pago sobre una cuenta simple no puede exceder el saldo pendiente.

11. Si un pago reduce el saldo pendiente a cero, la cuenta simple cambia a estado `paid`.

12. Si un pago no cubre completamente el saldo, la cuenta simple permanece activa.

13. Una cuenta simple pagada no puede recibir pagos adicionales.

14. Una cuenta simple puede reprogramarse si está en estado `pending` u `overdue`.

15. Reprogramar una cuenta simple no debe sobrescribir la fecha original de vencimiento.

La edición ordinaria tampoco modifica el vencimiento original ni el efectivo.
Únicamente la reprogramación cambia el efectivo y registra el antes y después.

16. La reprogramación crea o almacena una nueva fecha futura de pago.

17. Una cuenta simple reprogramada usa el estado `rescheduled`.

18. Una cuenta simple sin pagos puede editarse.

19. Una cuenta simple con pagos no puede editarse.

20. Una cuenta simple sin pagos puede eliminarse.

21. Una cuenta simple con pagos no puede eliminarse.

22. El historial de pagos de una cuenta simple debe ser inmutable.

### Payments

1. Un pago es un registro financiero histórico.

2. Los pagos deben registrarse en COP en el MVP.

3. Un pago siempre debe almacenar su fecha real de registro.

4. La fecha de pago debe asignarse automáticamente.

5. La fecha de pago no puede editarse manualmente.

6. Los pagos no pueden modificarse.

7. Los pagos no pueden eliminarse.

8. Los pagos deben reflejarse en la entidad financiera relacionada.

9. Un pago no puede existir sin afectar el estado, saldo o historial de la obligación correspondiente.

10. Deben prevenirse pagos duplicados sobre la misma obligación.

### Incomes

1. Un ingreso representa dinero recibido o esperado por el usuario.

2. Un ingreso puede ser:
   - Único.
   - Recurrente.

3. Las frecuencias soportadas para ingresos recurrentes son:
   - Semanal.
   - Quincenal.
   - Mensual.

4. El monto del ingreso debe ser mayor que cero.

5. La frecuencia es obligatoria para ingresos recurrentes.

6. Un ingreso puede crearse como `pending` o `received`.

7. Un ingreso futuro se trata como `pending`.

8. Un ingreso con fecha actual o pasada puede guardarse como `received` si el usuario lo confirma.

9. Los ingresos recurrentes generan registros futuros automáticamente.

10. Cada instancia generada de un ingreso recurrente es independiente.

11. Cada instancia generada debe preservar comportamiento histórico real.

12. La generación de ingresos recurrentes no debe duplicar registros para el mismo periodo.

13. Un ingreso pendiente puede editarse libremente.

14. Un ingreso recibido puede editarse solo si se recalculan las métricas afectadas.

15. Editar un ingreso recibido requiere confirmación explícita del usuario.

16. Un ingreso puede eliminarse si se preserva la consistencia.

17. Eliminar un ingreso recibido requiere recalcular las métricas afectadas.

18. Eliminar un ingreso recibido puede requerir confirmación del usuario.

19. Los ingresos impactan directamente:
    - Saldo disponible.
    - Métricas financieras.
    - Proyección financiera.

### Categories

1. El sistema incluye categorías predeterminadas.

2. Las categorías predeterminadas son visibles para todos los usuarios.

3. Los usuarios pueden crear categorías personalizadas.

4. Las categorías personalizadas son visibles únicamente para el usuario que las creó.

5. Las categorías son independientes por tipo de entidad.

6. Una categoría pertenece a un tipo específico de entidad.

7. Un usuario no puede crear categorías con nombres duplicados dentro del mismo tipo de entidad.

8. Una categoría predeterminada no puede eliminarse.

9. Una categoría predeterminada puede ocultarse por usuario.

10. Ocultar una categoría predeterminada es solo una preferencia visual para ese usuario.

11. Una categoría personalizada puede ser editada por su propietario.

12. Una categoría personalizada puede eliminarse solo si no tiene obligaciones asociadas.

13. Una categoría no puede eliminarse si está asociada a obligaciones existentes.

14. El tipo de una categoría no puede cambiarse si la categoría tiene obligaciones asociadas.

15. El cambio de nombre de una categoría está permitido si no genera duplicados dentro del mismo tipo.

### Notifications

1. Las notificaciones se generan para ayudar al usuario a dar seguimiento a sus obligaciones.

2. Las notificaciones aplican únicamente a obligaciones pendientes o vencidas.

3. No deben generarse notificaciones para obligaciones ya pagadas.

4. El sistema debe generar un recordatorio 2 días antes del vencimiento.

5. El sistema debe generar una notificación el día del vencimiento.

6. El sistema debe generar un recordatorio 2 días después del vencimiento si la obligación sigue pendiente.

7. El sistema debe generar un recordatorio 7 días después del vencimiento si la obligación sigue pendiente.

8. Las notificaciones no deben duplicarse para la misma obligación y evento.

9. Los recordatorios pueden enviarse por correo si el usuario lo habilita.

10. Los canales de notificación soportados en el MVP son:
    - In-app.
    - Email.

11. Un fallo de correo no debe impedir la consulta de las notificaciones internas.

12. Las notificaciones in-app deben pertenecer únicamente al usuario autenticado.

13. Una notificación puede marcarse como leída.

14. El estado de lectura de una notificación debe persistir.

15. Las notificaciones similares pueden agruparse para reducir saturación al usuario.

16. Las notificaciones agrupadas no deben perder información relevante.

17. La agrupación de notificaciones puede ocurrir por tipo de evento y rango de tiempo.

### Metrics

1. Las métricas deben calcularse a partir de datos financieros consistentes.

2. Las métricas no deben contener inconsistencias entre módulos.

3. El total pagado debe calcularse a partir de pagos registrados válidos.

4. El total pendiente debe incluir cuotas pendientes de créditos y saldos pendientes de cuentas simples.

5. El total pendiente no debe incluir cuotas pagadas.

6. El total pendiente no debe incluir cuotas canceladas.

7. El total vencido debe incluir únicamente obligaciones en estado `overdue`.

8. El conteo de cuotas pendientes debe incluir cuotas en estado `pending` y `overdue`.

9. El progreso de créditos debe calcularse usando cuotas pagadas frente al total de cuotas.

10. Las obligaciones próximas a vencer deben incluir únicamente obligaciones en estado `pending`.

11. Las obligaciones próximas a vencer deben ordenarse por fecha más cercana.

12. Las obligaciones vencidas deben mostrar únicamente obligaciones en estado `overdue`.

13. Los valores del dashboard deben retornar cero cuando no existan datos financieros.

14. El saldo financiero proyectado debe usar ingresos pendientes y obligaciones pendientes del periodo evaluado.

15. El saldo financiero real debe usar ingresos recibidos y pagos registrados.

Los cobros cuentan como entradas reales; no se vuelven a contar como ingresos
recibidos. Los saldos pendientes por cobrar son proyección. Todos los
componentes del cálculo se leen en la misma instantánea.

---

## Validation Rules

### Authentication Validation

1. El formato del email debe ser válido para registro con email y contraseña.

2. El email debe ser único.

3. La contraseña debe cumplir criterios mínimos de seguridad.

4. Las contraseñas débiles deben rechazarse.

5. Las credenciales de inicio de sesión deben validarse antes de crear una sesión.

6. Los mensajes de error de inicio de sesión deben ser genéricos.

7. Un token de recuperación de contraseña debe ser válido, no expirado y no usado.

8. La autenticación externa debe retornar una identidad válida antes de permitir acceso.

9. Una cuenta externa ya vinculada a otro usuario no puede vincularse nuevamente.

### Credit Validation

1. El capital inicial de un crédito calculado debe ser válido. Para cuotas
   conocidas se valida el importe de la cuota y el total comprometido.

2. Solo el crédito calculado requiere una tasa de interés válida.

3. El número de cuotas del crédito debe ser válido.

4. La fecha de inicio del crédito debe ser válida.

5. El cálculo de cuotas debe completarse correctamente antes de crear el crédito.

6. Un crédito no puede crearse si el plan de su modalidad no puede generarse de forma consistente.

7. El pago de una cuota debe ser igual al valor de la cuota.

8. El pago de una cuota debe rechazarse si existen cuotas anteriores sin pagar.

9. El pago de una cuota debe rechazarse si la cuota ya está pagada.

10. La edición de un crédito debe rechazarse si alguna cuota está en estado `paid` o `paid late`.

11. La eliminación de un crédito debe rechazarse si tiene pagos asociados.

12. La liquidación de un crédito debe rechazarse si el crédito ya está completado.

13. La liquidación de un crédito debe rechazarse si el crédito no tiene saldo pendiente.

### Simple Account Validation

1. El monto de una cuenta simple debe ser válido.

2. El tipo de cuenta simple es obligatorio.

3. La fecha de vencimiento de una cuenta simple debe ser válida.

4. Un pago sobre una cuenta simple debe ser mayor que cero.

5. Un pago sobre una cuenta simple no debe exceder el saldo pendiente.

6. Un pago sobre una cuenta simple debe rechazarse si la cuenta ya está pagada.

7. Una cuenta simple puede pagarse solo si su estado permite pagos activos.

8. La reprogramación de una cuenta simple debe usar una nueva fecha válida.

9. La edición de una cuenta simple debe rechazarse si existen pagos.

10. La eliminación de una cuenta simple debe rechazarse si existen pagos.

### Income Validation

1. El monto de un ingreso debe ser mayor que cero.

2. La fecha de un ingreso debe ser válida.

3. El tipo de ingreso debe ser válido.

4. La frecuencia es obligatoria para ingresos recurrentes.

5. La frecuencia debe ser uno de los valores soportados:
   - Semanal.
   - Quincenal.
   - Mensual.

6. Solo los ingresos pendientes pueden marcarse como recibidos.

7. Marcar nuevamente como recibido un ingreso ya recibido no debe generar efectos duplicados.

8. Editar ingresos recibidos debe recalcular las métricas afectadas.

9. Eliminar ingresos recibidos debe recalcular las métricas afectadas.

10. La generación de ingresos recurrentes debe verificar si el periodo ya fue generado.

### Category Validation

1. El nombre de la categoría debe ser válido.

2. El tipo de categoría debe ser válido.

3. Los nombres de categoría deben ser únicos por usuario y tipo de entidad.

4. Los nombres duplicados dentro del mismo tipo deben rechazarse.

5. Una categoría personalizada puede eliminarse solo cuando no tiene obligaciones asociadas.

6. Una categoría predeterminada no puede eliminarse.

7. Una categoría predeterminada solo puede ocultarse.

8. El cambio de tipo de una categoría debe rechazarse si ya tiene obligaciones asociadas.

### Notification Validation

1. Una notificación debe generarse solo para una obligación válida pendiente o vencida.

2. Una notificación no debe generarse para una obligación ya pagada.

3. Una notificación no debe duplicar una notificación existente para la misma obligación y evento.

4. Una notificación debe respetar los canales habilitados por el usuario.

5. Una notificación agrupada debe preservar toda la información relevante de las obligaciones.

### Metric Validation

1. Las métricas deben calcularse usando únicamente registros financieros válidos.

2. Las métricas no deben incluir registros eliminados o inválidos.

3. Las métricas no deben hacer doble conteo entre pagos y obligaciones pendientes.

4. El saldo real debe incluir únicamente ingresos recibidos reales y pagos registrados reales.

5. El saldo proyectado debe incluir únicamente ingresos pendientes elegibles y obligaciones pendientes.

6. Los ingresos pendientes fuera del periodo evaluado no deben afectar el saldo proyectado.

---

## State & Transition Rules

### Credit States

Estados válidos de crédito:

1. `active`
2. `completed`
3. `liquidated`

Reglas de estado de crédito:

1. Un crédito recién creado inicia como `active`.

2. Un crédito permanece `active` mientras exista al menos una cuota pendiente o vencida.

3. Un crédito cambia a `completed` cuando todas sus cuotas están pagadas.

4. Un crédito puede alcanzar un estado final cerrado mediante liquidación anticipada.

5. Un crédito completado o liquidado no puede editarse.

6. Un crédito completado o liquidado no puede eliminarse.

7. El estado del crédito debe mantenerse consistente con el estado de sus cuotas.

### Installment States

Estados válidos de cuota:

1. `pending`
2. `paid`
3. `paid late`
4. `overdue`
5. `cancelled`

Reglas de estado de cuota:

1. Una cuota recién generada inicia como `pending`.

2. Una cuota pendiente cambia a `overdue` cuando la fecha actual es mayor que su fecha de vencimiento.

3. Una cuota pendiente cambia a `paid` cuando se paga a tiempo.

4. Una cuota vencida cambia a `paid late` cuando se paga después de su fecha de vencimiento.

5. Las cuotas pagadas no deben regresar a estados `pending` u `overdue`.

6. Las cuotas canceladas no deben afectar egresos.

7. La fecha de vencimiento de una cuota debe permanecer inmutable.

8. Las cuotas deben mostrarse en orden cronológico.

### Simple Account States

Estados válidos de cuenta simple:

1. `pending`
2. `overdue`
3. `rescheduled`
4. `paid`

Reglas de estado de cuenta simple:

1. Una cuenta simple recién creada inicia como `pending`.

2. Una cuenta simple pendiente cambia a `overdue` cuando la fecha actual supera su fecha de vencimiento.

3. Una cuenta simple pendiente o vencida puede cambiar a `rescheduled` cuando el usuario la reprograma.

4. Una cuenta simple cambia a `paid` cuando su saldo pendiente llega a cero.

5. Una cuenta simple pagada no debe regresar a estados activos.

6. Una cuenta simple pagada no puede recibir pagos adicionales.

7. La reprogramación debe preservar la fecha original de vencimiento.

### Income States

Estados válidos de ingreso:

1. `pending`
2. `received`

Reglas de estado de ingreso:

1. Un ingreso futuro inicia como `pending`.

2. Un ingreso pendiente puede cambiar a `received`.

3. Un ingreso recibido representa dinero real.

4. Un ingreso recibido afecta la disponibilidad real.

5. Un ingreso pendiente afecta la disponibilidad proyectada únicamente cuando está dentro del periodo evaluado.

6. Un ingreso recibido puede editarse solo con recalculación de métricas afectadas.

7. Eliminar un ingreso recibido requiere recalcular métricas afectadas.

### Notification States

Estados válidos de lectura de notificación:

1. `unread`
2. `read`

Reglas de estado de notificación:

1. Una nueva notificación in-app inicia como no leída, salvo que se especifique lo contrario.

2. Una notificación puede marcarse como leída.

3. Una notificación leída debe permanecer leída salvo que exista una funcionalidad válida que indique lo contrario.

---

## Data Integrity Rules

1. Las operaciones financieras deben preservar la consistencia entre todas las entidades afectadas.

2. Registrar un pago debe actualizar:
   - El registro de pago.
   - El estado o saldo de la obligación relacionada.
   - Las métricas financieras afectadas.

3. Un pago no debe almacenarse si falla la actualización de la obligación relacionada.

4. La actualización de una obligación no debe finalizarse si falla la creación del pago relacionado.

5. La creación de un crédito debe crear el plan completo de cuotas de forma consistente.

6. Un crédito no debe existir con un plan de cuotas incompleto después de su creación.

7. El plan de cuotas de un crédito no debe producir un saldo final inválido.

8. El saldo de una cuenta simple nunca debe ser negativo.

9. Un pago nunca debe exceder el saldo restante de una cuenta simple.

10. El pago de una cuota de crédito nunca debe diferir del valor de la cuota.

11. Los cálculos financieros no deben depender del formato visual de los números.

12. Todos los valores monetarios en el MVP deben manejarse en COP.

13. El sistema debe evitar pagos duplicados.

14. El sistema debe evitar ingresos recurrentes duplicados en el mismo periodo.

15. El sistema debe evitar notificaciones duplicadas para el mismo evento.

16. Si un proceso automático se reintenta, no debe crear registros financieros o notificaciones duplicadas.

17. Las métricas deben recalcularse o mantenerse consistentes después de operaciones que afecten valores financieros.

18. Eliminar o editar ingresos debe preservar la consistencia de métricas.

19. La eliminación de categorías debe bloquearse cuando existan entidades financieras asociadas.

20. La eliminación de créditos o cuentas simples debe bloquearse cuando exista historial de pagos.

21. Los registros financieros históricos no deben eliminarse si son necesarios para trazabilidad.

22. El sistema no debe dejar al usuario con estados financieros inconsistentes después de errores.

---

## Automation Rules

1. El sistema debe evaluar automáticamente cuotas vencidas.

2. El sistema debe evaluar automáticamente cuentas simples vencidas.

3. La evaluación de vencimientos debe basarse en la fecha actual del sistema.

4. Una cuota pendiente de crédito cambia a vencida cuando la fecha actual es mayor que su fecha de vencimiento.

5. Una cuenta simple pendiente cambia a vencida cuando la fecha actual es mayor que su fecha de vencimiento.

6. Las obligaciones pagadas no deben ser modificadas por la automatización de vencimientos.

7. El sistema debe completar automáticamente un crédito cuando todas sus cuotas estén pagadas.

8. El sistema debe generar automáticamente registros de ingresos recurrentes según la frecuencia configurada.

9. La generación de ingresos recurrentes no debe duplicar registros para el mismo periodo.

   La recurrencia mensual conserva el día contractual y se ajusta temporalmente
   al fin de mes. La quincenal usa el día 15 y el último día de mes. Cambiar una
   ocurrencia no altera ese calendario. Terminar una serie preserva los ingresos
   recibidos y no activa nuevas series. Editar un ingreso recibido conserva la
   fecha de recepción efectiva.

10. Cada instancia de ingreso recurrente generada automáticamente debe ser independiente.

11. El sistema debe generar automáticamente notificaciones según las fechas de vencimiento de las obligaciones.

12. La automatización de notificaciones debe evaluar:
    - 2 días antes del vencimiento.
    - Día del vencimiento.
    - 2 días después del vencimiento.
    - 7 días después del vencimiento.

13. La automatización de notificaciones debe generar notificaciones solo para obligaciones que sigan pendientes o vencidas.

14. La automatización de notificaciones debe detenerse para obligaciones ya pagadas.

15. La automatización de notificaciones debe evitar duplicados para la misma obligación y evento.

16. Las notificaciones similares pueden agruparse cuando múltiples eventos relacionados ocurren en el mismo rango de tiempo.

17. Los procesos automáticos deben registrar fallos internamente.

18. Los procesos automáticos fallidos deben permitir reintentos sin duplicar registros.

---

## Constraints & Restrictions

1. El MVP maneja valores monetarios en COP.

2. El sistema está enfocado inicialmente en gestión financiera personal.

3. El sistema está orientado inicialmente a una experiencia mobile-first.

4. Los pagos no pueden editarse.

5. Los pagos no pueden eliminarse.

6. Las fechas de vencimiento de cuotas no pueden modificarse mediante operaciones de pago.

7. Las fechas originales de vencimiento de cuentas simples no pueden sobrescribirse durante una reprogramación.

8. Los créditos con pagos no pueden editarse.

9. Los créditos con pagos no pueden eliminarse.

10. Las cuentas simples con pagos no pueden editarse.

11. Las cuentas simples con pagos no pueden eliminarse.

12. Las categorías predeterminadas no pueden eliminarse.

13. Las categorías personalizadas no pueden eliminarse si están en uso.

14. No se permiten categorías duplicadas dentro del mismo tipo de entidad para el mismo usuario.

15. Una cuota de crédito no puede pagarse parcialmente.

16. Una cuenta simple sí puede pagarse parcialmente.

17. Una cuenta simple no puede recibir pagos superiores a su saldo pendiente.

18. Una cuenta simple pagada no puede recibir nuevos pagos.

19. Un crédito completado no puede liquidarse nuevamente.

20. Un crédito sin saldo pendiente no puede liquidarse.

21. Los ingresos recibidos en fecha pasada o actual pueden requerir confirmación antes de tratarse como recibidos.

22. Editar ingresos recibidos requiere recalcular métricas financieras.

23. Eliminar ingresos recibidos requiere recalcular métricas financieras.

24. El sistema no debe exponer información financiera sensible en contextos inseguros de notificación.

25. El usuario debe poder desactivar canales de notificación.

26. Si falla la entrega por un canal de notificación, deben intentarse los demás canales disponibles.

27. Las operaciones que requieren consistencia financiera no deben dejar resultados parciales.

28. Condiciones offline o de indisponibilidad no deben permitir operaciones financieras críticas que puedan comprometer la consistencia.

---

## Auditability & Traceability Rules

1. El historial financiero debe preservarse.

2. Los pagos son registros históricos permanentes.

3. La fecha de pago debe reflejar la fecha real de registro.

4. La fecha de pago no debe poder editarse manualmente.

5. El historial de pagos de un crédito debe permanecer disponible después de su completitud o liquidación.

6. El historial de pagos de una cuenta simple debe permanecer disponible mientras la cuenta exista.

7. La liquidación de un crédito debe preservar la información previa de cuotas y pagos.

8. La reprogramación de una cuenta simple debe preservar la fecha original de vencimiento.

9. Los cambios de estado causados por pago, vencimiento automático, liquidación o completitud deben permanecer consistentes y trazables.

10. Los eventos financieros críticos deben poder auditarse sin exponer información sensible.

11. Los eventos críticos relevantes incluyen:
    - Creación de crédito.
    - Registro de pago.
    - Liquidación de crédito.
    - Generación automática de ingresos.
    - Cambios automáticos a estado vencido.

12. Los registros de auditoría no deben contener credenciales.

13. Los registros de auditoría no deben exponer información financiera sensible innecesariamente.

14. Los logs o registros de diagnóstico deben permitir investigar inconsistencias financieras.

15. El sistema debe preservar suficiente información histórica para explicar cómo se produjo una métrica.

---

## Assumptions

1. El sistema es un producto de gestión financiera personal para usuarios individuales.

2. Cada usuario posee y administra sus registros financieros de forma independiente.

3. El MVP usa COP como única moneda soportada.

4. Créditos, cuentas simples, ingresos, pagos, categorías, notificaciones y métricas están asociados a un usuario.

5. Las cuotas de crédito se generan completamente al momento de crear el crédito.

6. El orden de pago de cuotas de crédito es estrictamente cronológico.

7. Los pagos son inmutables porque representan eventos financieros históricos reales.

8. Las métricas dependen de registros financieros persistidos y de la fecha actual del sistema.

9. El saldo financiero real y el saldo financiero proyectado deben permanecer conceptualmente separados.

10. Los ingresos recurrentes se representan como registros de ingreso generados de forma independiente.

11. Los procesos automáticos pueden reintentarse y deben comportarse sin crear duplicados.

12. Las preferencias de notificación pertenecen a cada usuario.

13. Las categorías predeterminadas son parte de la base del sistema y no pueden eliminarse globalmente.

14. Las categorías personalizadas existen únicamente dentro del contexto del usuario que las creó.

15. El producto debe permanecer entendible como una herramienta de finanzas personales, no como un sistema contable complejo.
