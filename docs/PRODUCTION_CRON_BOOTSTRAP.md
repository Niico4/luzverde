# Primer despliegue con pg_cron activo

Usa este procedimiento solo para instalar las 45 migraciones auditadas en
una base nueva (o reanudar esa misma instalación). No uses el historial
canónico directamente para ese primer push.

El generador comprueba la huella de las 45 migraciones y crea un directorio
temporal sin vínculo, seeds, roles ni configuración de Vault. Solo envuelve
las versiones `20261207001000` y `20261210062155`: un único `DO` ejecuta el SQL
original, busca el job por nombre y propietario, llama a
`cron.alter_job(..., active := false)` y verifica el resultado. El launcher
solo ve filas confirmadas; si falla cualquier paso, se revierte el `DO`
entero, incluso si falla después de crear el job. Feedback y el fallback
diario ya se crean y pausan en sus respectivas transacciones históricas.
Las demás actualizaciones de cron cambian comando o frecuencia, sin activar
los jobs. No se necesita una transacción global ni permisos de superusuario.

## Comandos para la ventana autorizada

Desde la raíz del repositorio, con Supabase CLI 3.5.0 y `psql`. Usa la
conexión **directa** o el pooler **en modo sesión**, con el rol efectivo
`postgres`. No uses el pooler transaccional. Define `PROD_DB_URL` sin
contraseña, comprueba manualmente el host/ref y entrega la contraseña por
`PGPASSWORD` desde el gestor de secretos. No actives trazado de shell.

```sh
set -eu
umask 077
export PGSSLMODE=require
: "${PROD_DB_URL:?Falta la URL de producción sin contraseña}"
: "${PGPASSWORD:?Carga la contraseña desde el gestor de secretos}"
WORK=$(mktemp -d)
BUNDLE="$WORK/bootstrap"
python3 scripts/prepare-production-bootstrap.py "$BUNDLE"

psql "$PROD_DB_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
select current_user, current_database(), current_setting('server_version');
select extname, extversion from pg_extension
where extname in ('pg_cron', 'pg_net', 'supabase_vault');
select to_regclass('supabase_migrations.schema_migrations') as history,
       to_regclass('public.users') as product_schema;
SQL

supabase --workdir "$BUNDLE" db push --remote="$PROD_DB_URL" --skip-vault --dry-run
```

En el primer intento, el esquema de producto debe estar vacío y el dry run
debe listar las 45 versiones. En una reanudación debe listar solo el sufijo
pendiente: comprueba que lo aplicado sea un prefijo exacto de este bundle y
que los jobs ya creados estén inactivos y sin ejecuciones. No continúes si
la base tiene un historial ajeno, jobs preexistentes o cambios manuales.
Usa un único operador; mantén la app cerrada, Vault sin configurar y los
invocadores externos deshabilitados durante la ventana.

```sh
supabase --workdir "$BUNDLE" db push --remote="$PROD_DB_URL" --skip-vault

for file in supabase/migrations/*.sql; do
  name=${file##*/}
  printf '%s\n' "${name%%_*}"
done | LC_ALL=C sort > "$WORK/expected"
psql "$PROD_DB_URL" -XAt -v ON_ERROR_STOP=1 -c \
  'select version from supabase_migrations.schema_migrations order by version' \
  > "$WORK/applied"
diff -u "$WORK/expected" "$WORK/applied"

psql "$PROD_DB_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
show cron.launch_active_jobs;
show cron.log_run;
select jobname, active, username from cron.job order by jobname;
select count(*) as executions from cron.job_run_details;
SQL

supabase db push --remote="$PROD_DB_URL" --skip-vault --dry-run
unset PGPASSWORD
```

Espera los tres jobs de LuzVerde con `active = false`, propietario
`postgres`, cero ejecuciones y ningún cambio pendiente en el dry run
canónico. `cron.log_run` debe estar activo para que el contador sea evidencia
operativa. Si un push falla o se pierde su respuesta, inspecciona primero
el historial y los jobs; reintenta **con el mismo bundle**, nunca con
archivos canónicos ni con `migration repair`. Guarda el bundle como evidencia:
la CLI registra las versiones y nombres originales y el SQL realmente
ejecutado en `statements`. Tras terminar, vuelve al repositorio canónico para
futuros pushes. La CLI probada compara versiones; no hay que editar su
historial. Activa cada job solo después de configurar y verificar sus
dependencias, como indica la [auditoría](PRODUCTION_DATABASE_AUDIT.md).

## Ensayo local

PostgreSQL 17.12, rol `postgres`, `pg_cron` y `pg_net` inicialmente ausentes,
Vault instalado y `cron.launch_active_jobs = on` durante toda la prueba.
Se forzó un error entre la creación y la pausa del cron de correo: ni el
job ni su versión quedaron registrados. Se reintentó con el bundle correcto:
44 versiones exactas, tres jobs inactivos, cero ejecuciones, cero usuarios,
17 categorías y 862 aserciones pgTAP aprobadas. El dry run con los archivos
canónicos no encontró migraciones pendientes.

El ensayo no certifica la creación de extensiones ni las ACL administradas
del proveedor; si producción rechaza la creación, lectura o modificación de
un job propio, el wrapper falla y revierte. La comprobación administrada
queda para la ventana autorizada.
