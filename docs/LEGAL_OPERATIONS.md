# Operación legal del lanzamiento

Nicolás Garzón atiende consultas, reclamos y bajas en **nicogarzon131@gmail.com**, incluso sin acceso a la cuenta. Antes de abrir registros: publicar dirección de correspondencia, teléfono, vigencia y periodo de vigencia de la base o criterio aplicable; aprobar política de conservación y confirmar contratos, ubicaciones y subencargados. Validar con asesoría colombiana. No presentar el plan de respaldos como operativo hasta el primer ensayo documentado.

## Autorizaciones y despliegue

Mantener registro público y workers cerrados durante la actualización. Para primera instalación usar `docs/PRODUCTION_CRON_BOOTSTRAP.md` con el bundle de 45 versiones; para upgrade aplicar solo `20261214210000_legal_acceptance.sql` antes del código nuevo. Las cuentas anteriores no reciben evidencia retroactiva. Antes de reactivar mantenimiento, correos o Linear, revisar la base jurídica para trabajo pendiente de cuentas anteriores; mantener jobs apagados si no está confirmada. No revertir únicamente la migración para solucionar problemas de login.

Configurar `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` solo en servidor, iguales al cliente web de Supabase Google; registrar el callback HTTPS de Supabase para login/vinculación y `APP_URL/auth/google-registration` para registro; comprobar `AUTH_RECOVERY_SECRET`, `APP_URL` y `SUPABASE_SECRET_KEY`. El segundo callback usa PKCE, una cookie temporal firmada y el sujeto confirmado por Google. No se guardan tokens de Google en la evidencia. Antes de activar Google realizar un ensayo autorizado con cuenta nueva, cuenta existente, cancelación y estado caducado. No se ha contactado a Google en la validación local.

Para entregar prueba al titular verificado, consultar como operador SQL, por UUID confirmado:

```sql
select terms_version, privacy_version, declared_adult, accepted_at, source
from luzverde_private.legal_acceptances where user_id = :'user_id'::uuid;
```

Archivar los textos de ambas páginas y las tres declaraciones de `consent-form.tsx` con cada release antes de habilitarla. No cambiar un texto vigente bajo la misma versión. Para nuevas versiones cambiar constantes y validaciones SQL mediante otra migración y volver a solicitar aceptación. El registro prueba una declaración afirmativa, no una verificación documental de edad. No añadir IP, fecha de nacimiento ni documento al comprobante.

## Baja por correo: procedimiento del responsable

1. Acusar recibo, registrar fecha, estado y medio de respuesta en un registro restringido. No actuar solo por el `From` del mensaje. Buscar el UUID y correo vigente en Auth; enviar un desafío aleatorio de un solo uso al correo **registrado**, con plazo de 24 horas. Exigir respuesta con el desafío y confirmación expresa. Invalidarlo después. Para pérdida de acceso o representación, verificar por separado antes de actuar; nunca pedir contraseña o tokens de sesión.
2. Verificar deberes legales/contractuales concretos; si existe obligación de conservar, **no ejecutar** el borrado general. Documentar fundamento, campos mínimos, acceso, plazo y comunicar la decisión. No guardar una copia completa por precaución.
3. En ventana exclusiva, detener nuevas escrituras y workers (incluido envío directo de bienvenida); pausar jobs de LuzVerde y esperar a que terminen leases, solicitudes HTTP y envíos externos en vuelo. Identificar los tickets por `linear_issue_id` en `public.feedback_reports` antes de borrar. Eliminar o anonimizar el ticket y referencias derivadas según corresponda; confirmar el resultado en Linear. Revisar retención del proveedor de correo. No se puede retirar un mensaje ya entregado al destinatario. Si falla el proveedor, mantener la solicitud abierta.
4. Con `psql` y conexión SQL de operador, verificar destino, UUID y correo confirmado; ejecutar en la conexión autorizada:

```sh
psql "$DB_URL" -X -v user_id="$VERIFIED_UUID" -v verified_email="$VERIFIED_EMAIL" -f scripts/admin/erase-account.sql
```

La transacción elimina sesiones, refresh tokens, evidencia y datos vinculados. Solo el operador puede usarla; los triggers de inmutabilidad se suspenden exclusivamente bajo bloqueo de tabla dentro de la transacción, no RLS. Si falla, rollback; no saltar constraints. Verificar ausencia en `auth.users`, `auth.sessions`, `public.users`, entregas, feedback y evidencia por UUID, comprobar otra cuenta intacta y reabrir los servicios. Un reintento con cuenta ausente requiere verificar si ya se confirmó la transacción, no sustituir el UUID. Responder al titular indicando alcance y copias pendientes de rotación.

## Propuesta pendiente de aprobación para Supabase Free

No depender de acceso a backups gestionados ni PITR. Proponer dump lógico nocturno consistente (formato custom de PostgreSQL 17) incluyendo Auth, finanzas, procedimientos y evidencia; inventariar propietarios, extensiones, permisos y configuración administrada que no restaura un dump. Guardar secretos de configuración por separado en un gestor. Cifrar en streaming con `age` hacia clave pública de recuperación antes de salir del host; almacenar en bucket privado fuera del proyecto, con TLS, acceso mínimo, MFA y clave privada separada bajo custodia de Nicolás. Sin copias planas en CI ni credenciales en logs. Alertar por fallo o copia anterior a 24 h. Objetivos propuestos: pérdida máxima 24 h y recuperación en 1 día, no garantías.

Retener 30 copias diarias; expirar objetos y versiones anteriores a 30 días. Mantener por esa ventana un registro mínimo y restringido de UUID suprimidos para no reintroducirlos desde respaldos; purgarlo al expirar la última copia afectada salvo deber justificado. Mensualmente restaurar en entorno aislado sin cron, correo, Google ni Linear; verificar integridad, RLS, usuarios, totales, recibos y reaplicar bajas antes de abrir accesos. Destruir el entorno de ensayo y documentar duración, fecha y resultado. Aprobar presupuesto, proveedor/región, retención, custodio alterno, recuperación de clave y prueba inicial antes de declarar operativa la estrategia.
