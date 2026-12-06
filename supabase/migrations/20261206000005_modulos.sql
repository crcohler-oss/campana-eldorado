-- Etapa 4: Referentes, Agenda, Reclamos y Tablero.

-- resumen_circuitos() suma actividades_semana y el termómetro pasa a incluir el día de hace 30 (como el
-- prototipo: "últimos 30 días" = de hoy a hace 30 días inclusive). Cambia el tipo de resultado: hay que
-- borrarla y crearla de nuevo.
drop function public.resumen_circuitos();

create or replace function public.resumen_circuitos()
returns table (
  circuito                    int,
  puntos_por_tipo             jsonb,    -- {"floja": {"n": 2, "intensidad": 7}, ...}
  votantes_aprox              int,
  referentes_total            int,
  referentes_activos          int,      -- último contacto hace 15 días o menos
  referentes_para_llamar      int,      -- nunca contactados o hace más de 15 días
  familias                    int,
  actividades_hechas_semana   int,      -- semana de lunes a domingo, hora de Argentina
  actividades_planif_semana   int,
  actividades_semana          int,      -- todas las de la semana salvo suspendidas (denominador de "hechas / planificadas")
  actividades_vencidas        int,      -- planificadas con fecha pasada
  puertas_semana              int,
  contactos_semana            int,
  reclamos_abiertos           int,      -- Relevado o En gestión
  reclamos_abiertos_30        int,      -- abiertos hace más de 30 días
  reclamos_resueltos_mes      int,
  apoyan_30                   int,      -- termómetro: actividades hechas entre hoy y hace 30 días
  indecisos_30                int,
  no_apoyan_30                int
)
language sql stable security definer
set search_path = ''
as $$
  with h as (
    select public.hoy_ar() as hoy,
           date_trunc('week', public.hoy_ar())::date as lunes,
           date_trunc('month', public.hoy_ar())::date as mes
  ),
  pt as (
    select p.circuito, p.tipo, count(*)::int as n, sum(p.intensidad)::int as intensidad,
           sum(p.votantes)::int as votantes
    from public.puntos p group by p.circuito, p.tipo
  )
  select
    c.numero,
    coalesce((select jsonb_object_agg(pt.tipo, jsonb_build_object('n', pt.n, 'intensidad', pt.intensidad))
              from pt where pt.circuito = c.numero), '{}'::jsonb),
    coalesce((select sum(pt.votantes)::int from pt where pt.circuito = c.numero and pt.tipo = 'vot'), 0),
    (select count(*)::int from public.referentes r where r.circuito = c.numero),
    (select count(*)::int from public.referentes r
      where r.circuito = c.numero and r.ultimo_contacto >= h.hoy - 15),
    (select count(*)::int from public.referentes r
      where r.circuito = c.numero and (r.ultimo_contacto is null or r.ultimo_contacto < h.hoy - 15)),
    (select coalesce(sum(r.familias), 0)::int from public.referentes r where r.circuito = c.numero),
    (select count(*)::int from public.actividades a
      where a.circuito = c.numero and a.estado = 'Hecha' and a.fecha between h.lunes and h.lunes + 6),
    (select count(*)::int from public.actividades a
      where a.circuito = c.numero and a.estado = 'Planificada' and a.fecha between h.lunes and h.lunes + 6),
    (select count(*)::int from public.actividades a
      where a.circuito = c.numero and a.estado <> 'Suspendida' and a.fecha between h.lunes and h.lunes + 6),
    (select count(*)::int from public.actividades a
      where a.circuito = c.numero and a.estado = 'Planificada' and a.fecha < h.hoy),
    (select coalesce(sum(a.puertas), 0)::int from public.actividades a
      where a.circuito = c.numero and a.estado = 'Hecha' and a.fecha between h.lunes and h.lunes + 6),
    (select coalesce(sum(a.contactos), 0)::int from public.actividades a
      where a.circuito = c.numero and a.estado = 'Hecha' and a.fecha between h.lunes and h.lunes + 6),
    (select count(*)::int from public.reclamos q
      where q.circuito = c.numero and q.estado in ('Relevado', 'En gestión')),
    (select count(*)::int from public.reclamos q
      where q.circuito = c.numero and q.estado in ('Relevado', 'En gestión') and q.fecha < h.hoy - 30),
    (select count(*)::int from public.reclamos q
      where q.circuito = c.numero and q.estado = 'Resuelto' and q.fecha_resolucion >= h.mes),
    (select coalesce(sum(a.apoyan), 0)::int from public.actividades a
      where a.circuito = c.numero and a.estado = 'Hecha' and a.fecha >= h.hoy - 30 and a.fecha <= h.hoy),
    (select coalesce(sum(a.indecisos), 0)::int from public.actividades a
      where a.circuito = c.numero and a.estado = 'Hecha' and a.fecha >= h.hoy - 30 and a.fecha <= h.hoy),
    (select coalesce(sum(a.no_apoyan), 0)::int from public.actividades a
      where a.circuito = c.numero and a.estado = 'Hecha' and a.fecha >= h.hoy - 30 and a.fecha <= h.hoy)
  from public.circuitos c, h
  where public.tengo_perfil()
  order by c.numero
$$;
revoke execute on function public.resumen_circuitos() from public, anon;
grant execute on function public.resumen_circuitos() to authenticated;

-- Actualización en vivo de los módulos (Realtime respeta RLS).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.referentes, public.actividades, public.reclamos;
  end if;
end $$;
