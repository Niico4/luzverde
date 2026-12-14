# Operación de recordatorios por correo

El mantenimiento global genera avisos internos para cuotas de créditos activos,
cuentas por pagar y cuentas por cobrar. Usa la fecha de negocio de
`America/Bogota`. Los eventos corresponden a los días −2 a −1, 0, +2 a +6 y
+7 en adelante. Cada obligación puede generar un aviso por evento y revisión de
vencimiento. Cambiar la fecha incrementa la revisión incluso si se vuelve a
una fecha anterior. Cuando se elimina una obligación, sus avisos quedan en el
historial sin enlace al registro eliminado.

La cola conserva la agrupación por usuario, destinatario, evento y día mientras
la entrega está abierta y nunca se ha reclamado. Un aviso nuevo puede abrir otro
grupo el mismo día. `notification_ids` conserva el grupo original;
`authorized_notification_ids` registra el subconjunto autorizado. Solo ese
subconjunto recibe `email_sent_at` tras confirmar la aceptación SMTP.

Las preferencias ausentes se tratan como desactivadas. Desactivar no afecta los
avisos internos ni los correos transaccionales. Reactivar permite avisos
creados desde la nueva activación; no recupera la cola anterior. La autorización
bloquea primero la identidad, luego las preferencias y finalmente la entrega.
Una desactivación ya confirmada gana antes de autorizar. El resultado no
revoca una autorización ya confirmada; los cambios financieros se evalúan con
los datos confirmados al consultar la vigencia, sin mantener bloqueos durante
SMTP. Un envío interrumpido después de autorizar puede quedar incierto y
requiere revisión manual, sin reenvío automático.

## Despliegue

1. Verificar el build en staging y ensayar el cambio sobre una copia con datos.
   En la ventana de despliegue, pausar `luzverde-email-deliveries`, los
   invocadores externos del endpoint y el tráfico de la aplicación anterior
   que pueda iniciar el envío de bienvenida. Esperar que terminen las
   ejecuciones y solicitudes activas.
2. Aplicar `20261214170117_harden_reminder_lifecycle.sql` y publicar la aplicación
   que consume `authorize_email_delivery`. La migración retira
   `begin_email_delivery`; un worker antiguo que intente autorizar fallará
   antes de SMTP. No volver a habilitar ese worker para revertir la aplicación.
3. En Vercel, verificar `APP_URL` (origen HTTPS canónico), `CRON_SECRET`,
   `SUPABASE_SECRET_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`,
   `SMTP_REQUIRE_TLS`, las credenciales SMTP y `EMAIL_FROM` de un dominio
   verificado. Configurar `EMAIL_MESSAGE_ID_DOMAIN` para ese dominio. Los
   secretos son de servidor. Confirmar que el plan permite `maxDuration = 240`
   segundos para el endpoint Node.js; `pg_net` espera hasta 250 segundos.
4. En Supabase Vault, configurar `luzverde_app_url` con el mismo origen
   accesible desde la base de datos y `luzverde_cron_secret` con el mismo
   `CRON_SECRET`. Comprobar presencia por nombre en `vault.secrets`, sin
   seleccionar valores. Probar `POST /api/cron/deliveries` sin credenciales
   (401) y hacer la prueba autorizada con una cola de staging y un sumidero
   SMTP. Rehabilitar el job y verificar una respuesta real.

## Supervisión

```sql
select jobname, schedule, active from cron.job
where jobname in ('luzverde-daily-maintenance', 'luzverde-email-deliveries');

select name from vault.secrets
where name in ('luzverde_app_url', 'luzverde_cron_secret');

select run_date, status, started_at, finished_at, error
from public.automation_runs order by started_at desc limit 20;

select requested_at, observed_at, status_code, outcome
from public.email_dispatch_requests order by requested_at desc limit 20;

select skip_reason, uncertain_at is not null as uncertain, attempts, count(*)
from public.notification_deliveries
where finished and accepted_at is null
group by 1, 2, 3;
```

El mantenimiento está programado a las 12:00 UTC (07:00 Bogotá con pg_cron en
UTC); verificar `SHOW cron.timezone`. Si falla, consultar `automation_runs`
y, tras corregir la causa, volver a ejecutar el mantenimiento con la fecha
vigente. La cola se procesa cada minuto cuando hay trabajo disponible. La
siguiente ejecución registra el resultado de `pg_net`; las respuestas
perdidas se marcan a los 15 minutos y los registros se conservan 30 días.
Un HTTP 2xx confirma que el endpoint respondió, no que todos los mensajes
fueron aceptados. Vigilar por separado entregas terminales e inciertas y fallos
de pg_cron. No incluir destinatarios, payloads ni secretos en alertas.
