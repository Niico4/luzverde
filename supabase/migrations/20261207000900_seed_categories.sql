-- Default system categories. They are global, read-only and can only be hidden
-- per user.

insert into public.categories (user_id, name, entity_scope, is_system)
select v.user_id, v.name, v.scope, true
from (
  values
    (null::uuid, 'Vivienda', 'CREDIT'::public.entity_scope),
    (null::uuid, 'Vehículo', 'CREDIT'::public.entity_scope),
    (null::uuid, 'Educación', 'CREDIT'::public.entity_scope),
    (null::uuid, 'Personal', 'CREDIT'::public.entity_scope),
    (null::uuid, 'Tarjeta de crédito', 'CREDIT'::public.entity_scope),
    (null::uuid, 'Otros', 'CREDIT'::public.entity_scope),
    (null::uuid, 'Préstamo personal', 'SIMPLE_ACCOUNT'::public.entity_scope),
    (null::uuid, 'Servicios', 'SIMPLE_ACCOUNT'::public.entity_scope),
    (null::uuid, 'Arriendo', 'SIMPLE_ACCOUNT'::public.entity_scope),
    (null::uuid, 'Familia', 'SIMPLE_ACCOUNT'::public.entity_scope),
    (null::uuid, 'Otros', 'SIMPLE_ACCOUNT'::public.entity_scope),
    (null::uuid, 'Salario', 'INCOME'::public.entity_scope),
    (null::uuid, 'Freelance', 'INCOME'::public.entity_scope),
    (null::uuid, 'Negocio', 'INCOME'::public.entity_scope),
    (null::uuid, 'Remesas', 'INCOME'::public.entity_scope),
    (null::uuid, 'Arriendo', 'INCOME'::public.entity_scope),
    (null::uuid, 'Otros', 'INCOME'::public.entity_scope)
) as v(user_id, name, scope)
where not exists (
  select 1
  from public.categories c
  where c.is_system
    and c.entity_scope = v.scope
    and lower(btrim(c.name)) = lower(btrim(v.name))
);
