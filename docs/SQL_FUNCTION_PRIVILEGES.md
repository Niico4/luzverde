# Privilegios de funciones SQL

`supabase/tests/09_function_execute_privileges.test.sql` es la lista aprobada de
firmas y permisos de las funciones de LuzVerde en `public` y `luzverde_private`.
La ejecuta `supabase test db`. Si se incorpora otro esquema propio, amplía el
alcance del inventario en esa prueba.

En cada migración que cree una función, define su ACL por firma exacta en la
misma transacción que el `CREATE FUNCTION`: revoca `EXECUTE` de `PUBLIC`,
`anon`, `authenticated` y `service_role`, y concede de nuevo solo a los roles
justificados. Actualiza la matriz pgTAP en el mismo cambio. Con `CREATE OR
REPLACE`, revisa la ACL existente: reemplazar el cuerpo no sustituye sus grants.
Los defaults de PostgreSQL y Supabase siguen vigentes; una función nueva no
nace cerrada por defecto.

Antes de retirar permisos, revisa el rol efectivo de cada llamada indirecta.
En particular, no retires el acceso de los tres roles API al hook
`luzverde_private.check_api_session()`, ni el de `authenticated` a
`public.require_user_id()` y `luzverde_private.has_active_session()`.

## Despliegue y reversión de SEC-04

Antes de desplegar, confirma con operaciones que ningún cliente externo con
`service_role` llama directamente a los generadores, al registro de eventos,
a otros auxiliares retirados o a RPC de usuario. Si existe uno, migra primero
al punto de entrada autorizado o documenta y prueba una excepción por firma.

Exporta `pg_proc.proacl` y su expansión mediante
`aclexplode(coalesce(proacl, acldefault('f', proowner)))` para las firmas
afectadas, incluyendo propietario, grantor, grantee y opción de grant.
Conserva el resultado anterior y posterior en el registro del despliegue.
Para revertir, crea una migración compensatoria con un `GRANT EXECUTE ON
FUNCTION esquema.función(tipos) TO rol` por cada grant eliminado que deba
reponerse. Usa la diferencia entre las dos capturas y conserva el grantor
y la opción originales; `grantee = 0` representa `PUBLIC`. No repongas
grants por esquema ni alteres los defaults. Recarga PostgREST al confirmar:
`NOTIFY pgrst, 'reload schema'`. Una reversión completa reabre las rutas
retiradas: verifica las ACL contra la captura previa, no contra la matriz
endurecida. Si la reversión se mantiene, alinea explícitamente las pruebas
con la política que quede desplegada.
