# Operación del feedback en Linear

El envío del usuario termina al guardar en PostgreSQL; el dispatcher es
independiente. La cola conserva hasta ocho reservas por reporte y cada lease
dura cinco minutos. El endpoint usa lotes de tres, de forma paralela, con un
presupuesto de hasta ocho segundos por petición a Linear y 60 segundos por
invocación. El job de feedback es independiente del de recordatorios.

## Staging y desactivación

1. Usa un equipo/proyecto de pruebas y una clave de Linear de mínimo alcance.
   Configura las variables `LINEAR_*` de `.env.example` solo en servidor.
   Verifica que estado, proyecto y etiquetas sean los de ese entorno.
2. Mantén `LINEAR_FEEDBACK_ENABLED=false`. Pausa el job
   `luzverde-feedback-dispatch` y sus invocadores externos; espera a que
   terminen los workers activos. Aplica las migraciones y despliega el worker
   que usa `reserve_feedback_reports`. La RPC anterior se retira; no
   rehabilites un worker antiguo contra el nuevo esquema.
3. Configura en Vault `luzverde_app_url` (origen HTTPS del entorno) y
   `luzverde_cron_secret` (igual a `CRON_SECRET` en la aplicación). Verifica
   la presencia por nombre en `vault.secrets` sin consultar valores. Confirma
   que el propietario del job puede ejecutar `pulse_feedback_reports` y que
   el host admite el límite de 60 segundos.
4. Antes de activar el job, prueba el endpoint sin credenciales (401), con
   la integración apagada (200 `disabled`) y con credenciales válidas en
   staging. En el proyecto de pruebas crea deliberadamente un reporte
   sintético de cada tipo. Comprueba que `issue.id` coincide con el UUID
   local y que una consulta `issue(id: ...)` lo recupera en el mismo proyecto.
   Esta verificación en el proveedor es un requisito del entorno; los tests
   automatizados controlados no prueban el contrato real de Linear.
5. Habilita el flag y luego el job con `cron.alter_job(jobid, active := true)`.
   Para revertir operativamente, pausa el job y cualquier invocador, apaga
   el flag y conserva cola e historial. Las entregas ya iniciadas pueden
   haber llegado a Linear.

```sql
select jobid, jobname, schedule, active, username
from cron.job where jobname = 'luzverde-feedback-dispatch';

select requested_at, observed_at, status_code, outcome
from public.feedback_dispatch_requests order by requested_at desc limit 20;

select id, sync_attempts, sync_error, next_sync_at
from public.feedback_reports
where synced_at is null and sync_attempts >= 8 and next_sync_at <= now()
order by next_sync_at;
```

El scheduler guarda estados HTTP, fallos de red y respuestas ausentes; el
registro `request_id = 0` indica la última configuración de Vault inválida.
Retiene metadatos durante 30 días. Revisa también `cron.job_run_details` por
fallos del propio job. Nunca copies cuerpos HTTP ni descripciones en alertas.

## Recuperación manual

Un 429 explícito deja el reporte en espera al menos una hora. Una creación
ambigua, un lease vencido o un fallo al persistir se recuperan solo consultando
el UUID, sin volver a crear. Al agotar intentos, espera que venza el lease y
consulta el UUID en Linear con acceso al proyecto correcto. Si la consulta no
es concluyente, deja la fila intacta y escala; un `not found` aislado no
demuestra que la mutación no se ejecutó. Para repetir **solo la consulta**,
un operador puede reabrir una reserva bajo condición:

```sql
update public.feedback_reports
set sync_attempts = 7, next_sync_at = clock_timestamp(),
    sync_lease = null, sync_error = 'LINEAR_SYNC_UNCONFIRMED'
where id = :report_id and synced_at is null
  and sync_attempts >= 8 and next_sync_at <= clock_timestamp();
```

Si el proveedor confirma que la creación fue rechazada definitivamente
(por ejemplo, la credencial no tenía acceso), corrige la configuración y
revisa manualmente el reporte antes de autorizar una primera creación.
Nunca restablezcas a cero los intentos de un envío ambiguo.

## Privacidad y eliminación

El payload lleva solo el comentario voluntario en un bloque de texto literal,
tipo, sección permitida, fecha y UUID. El bloque evita que Markdown del usuario
altere el contexto o se interprete como enlaces o menciones. No es una barrera
de seguridad para agentes: no conectes agentes que ejecuten instrucciones
extraídas del texto de Triage. Revisa el comportamiento de render de Linear
en staging. El formulario advierte que no deben incluirse datos sensibles.

No hay flujo de autoeliminación de cuentas en la aplicación. Para una solicitud
de privacidad, un operador debe verificar la identidad, bloquear la cuenta
para impedir nuevos reportes, pausar y drenar todos los workers y recopilar
los UUID **antes** de borrar la cuenta local. Busca cada UUID en Linear,
incluidos los no sincronizados con intentos previos; elimina o redacta los
datos según la política aplicable. Si un resultado es incierto, conserva el
inventario restringido y verifica la eliminación antes de cerrar el caso.
El borrado en PostgreSQL por cascada no borra Linear. Antes de producción se
debe asignar un responsable, definir retención y comprobar el procedimiento
completo con datos sintéticos. No habilites un flujo de eliminación automática
sin resolver primero esta coordinación.
