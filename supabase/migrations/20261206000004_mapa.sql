-- Etapa 3: mapa.

-- Nombres del equipo, para mostrar "cargado por" y elegir responsables. Solo id y nombre (sin email ni
-- teléfono), y solo para quienes cargan datos: el lector no lo necesita.
create or replace function public.nombres_equipo()
returns table (id uuid, nombre text, activo boolean)
language sql stable security definer
set search_path = ''
as $$
  select p.id, p.nombre, p.activo
  from public.perfiles p
  where public.mi_rol() in ('coordinador_general', 'coordinador_circuito', 'referente')
  order by p.nombre
$$;
revoke execute on function public.nombres_equipo() from public, anon;
grant execute on function public.nombres_equipo() to authenticated;

-- Actualización en vivo (Supabase Realtime respeta RLS: cada uno recibe solo los cambios que puede ver).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.puntos, public.contactos_privados;
  end if;
end $$;
