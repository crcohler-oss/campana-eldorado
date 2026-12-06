-- Etapa 2: usuarios, invitaciones y permisos (RLS) por rol.
--
-- Resumen de quién ve qué (detalle y tests en supabase/tests/database/02_permisos.test.sql):
--
--   tabla                 coordinador_general  coordinador_circuito   referente              lector
--   circuitos, barrios    lee / edita          lee                    lee                    lee
--   config                lee / edita          lee                    lee                    lee
--   perfiles              todos / edita        el suyo                el suyo                el suyo
--   invitaciones          todas / edita        —                      —                      —
--   puntos                todo                 sus circuitos          sus circuitos (borra   —
--   actividades, reclamos                                                solo lo que cargó)
--   referentes            todo                 sus circuitos          lee sus circuitos      —
--   escuelas, fiscales    todo                 sus circuitos          —                      —
--   contactos_privados    todo                 —                      —                      —
--   resumen_circuitos()   sí                   sí                     sí                     sí  (solo números)
--
-- Un usuario sin perfil activo (no invitado o dado de baja) no ve nada.

-- ---------- Funciones de permisos ----------
-- security definer para poder leer perfiles sin depender de sus propias políticas.
-- search_path vacío: evita que un objeto con el mismo nombre en otro esquema las secuestre.
create or replace function public.mi_rol()
returns public.rol_t
language sql stable security definer
set search_path = ''
as $$
  select rol from public.perfiles where id = auth.uid() and activo
$$;

create or replace function public.es_general()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(public.mi_rol() = 'coordinador_general', false)
$$;

-- ¿Puede trabajar (ver filas) en el circuito c? General: todos. Coordinador y referente: los asignados.
-- El lector nunca ve filas, solo agregados.
create or replace function public.puedo_circuito(c int)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles p
    where p.id = auth.uid() and p.activo
      and (p.rol = 'coordinador_general'
           or (p.rol in ('coordinador_circuito', 'referente') and c = any (p.circuitos)))
  )
$$;

-- ¿Puede coordinar el circuito c? General: todos. Coordinador: los asignados. Referente y lector: no.
create or replace function public.coordino_circuito(c int)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles p
    where p.id = auth.uid() and p.activo
      and (p.rol = 'coordinador_general' or (p.rol = 'coordinador_circuito' and c = any (p.circuitos)))
  )
$$;

create or replace function public.tengo_perfil()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select public.mi_rol() is not null
$$;

-- Fecha de hoy en Eldorado (la base corre en UTC).
create or replace function public.hoy_ar()
returns date
language sql stable
set search_path = ''
as $$
  select (now() at time zone 'America/Argentina/Buenos_Aires')::date
$$;

-- ---------- Perfiles: protección de rol, circuitos y estado ----------
-- Un usuario puede cambiar su nombre, pero solo el coordinador general cambia roles, circuitos o bajas.
-- Además, siempre tiene que quedar al menos un coordinador general activo.
create or replace function public.proteger_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and auth.uid() is not null and not public.es_general()
     and (new.rol is distinct from old.rol
          or new.circuitos is distinct from old.circuitos
          or new.activo is distinct from old.activo
          or new.email is distinct from old.email
          or new.id is distinct from old.id) then
    raise exception 'Solo el coordinador general puede cambiar roles, circuitos o bajas'
      using errcode = 'insufficient_privilege';
  end if;

  if old.rol = 'coordinador_general' and old.activo
     and (tg_op = 'DELETE' or new.rol <> 'coordinador_general' or not new.activo)
     and not exists (select 1 from public.perfiles p
                     where p.id <> old.id and p.rol = 'coordinador_general' and p.activo) then
    raise exception 'Tiene que quedar al menos un coordinador general activo'
      using errcode = 'check_violation';
  end if;

  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger perfiles_proteger
  before update or delete on public.perfiles
  for each row execute function public.proteger_perfil();

-- ---------- Invitaciones ----------
-- La app es cerrada: solo entra quien el coordinador general invitó por email. Al iniciar sesión por
-- primera vez con ese email (magic link) se crea su perfil con el rol y los circuitos de la invitación.
-- Un email sin invitación puede llegar a crear un usuario en auth, pero sin perfil no ve nada.
create table public.invitaciones (
  email           text primary key check (email = lower(trim(email)) and email like '%_@_%'),
  nombre          text not null check (length(trim(nombre)) > 0),
  rol             public.rol_t not null default 'lector',
  circuitos       int[] not null default '{}',
  usada_en        timestamptz,
  creado_por      uuid,
  creado_en       timestamptz not null default now(),
  actualizado_por uuid,
  actualizado_en  timestamptz,
  constraint invitaciones_circuitos_segun_rol check (
    rol in ('coordinador_general', 'lector') or cardinality(circuitos) > 0
  )
);

create trigger invitaciones_validar_circuitos
  before insert or update of circuitos on public.invitaciones
  for each row execute function public.validar_circuitos_perfil();
create trigger invitaciones_auditar
  before insert or update on public.invitaciones
  for each row execute function public.auditar();
alter table public.invitaciones enable row level security;

-- Crea el perfil de un usuario de auth a partir de su invitación, si existe y no tiene perfil.
create or replace function public.aplicar_invitacion(uid uuid, correo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv public.invitaciones;
begin
  select * into inv from public.invitaciones where email = lower(trim(correo)) and usada_en is null;
  if not found or exists (select 1 from public.perfiles where id = uid) then
    return;
  end if;
  insert into public.perfiles (id, nombre, email, rol, circuitos, creado_por)
    values (uid, inv.nombre, inv.email, inv.rol, inv.circuitos, inv.creado_por);
  update public.invitaciones set usada_en = now() where email = inv.email;
end;
$$;
revoke execute on function public.aplicar_invitacion(uuid, text) from public, anon, authenticated;

create or replace function public.al_crear_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.aplicar_invitacion(new.id, new.email);
  return new;
end;
$$;

create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.al_crear_usuario();

-- Si la invitación se carga cuando el usuario ya existe en auth (entró antes de ser invitado).
create or replace function public.al_crear_invitacion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid;
begin
  select id into uid from auth.users where lower(email) = new.email;
  if uid is not null then
    perform public.aplicar_invitacion(uid, new.email);
  end if;
  return null;
end;
$$;

create trigger invitaciones_aplicar
  after insert on public.invitaciones
  for each row execute function public.al_crear_invitacion();

-- ---------- Políticas ----------
-- Catálogos y ajustes: los leen todos los perfiles activos; los edita el coordinador general.
create policy circuitos_leer on public.circuitos for select to authenticated using (public.tengo_perfil());
create policy circuitos_editar on public.circuitos for all to authenticated
  using (public.es_general()) with check (public.es_general());

create policy barrios_leer on public.barrios for select to authenticated using (public.tengo_perfil());
create policy barrios_editar on public.barrios for all to authenticated
  using (public.es_general()) with check (public.es_general());

create policy config_leer on public.config for select to authenticated using (public.tengo_perfil());
create policy config_editar on public.config for all to authenticated
  using (public.es_general()) with check (public.es_general());

-- Perfiles: cada uno ve y edita (solo el nombre, ver trigger) el suyo; el general, todos.
create policy perfiles_leer on public.perfiles for select to authenticated
  using (id = auth.uid() or public.es_general());
create policy perfiles_editar_propio on public.perfiles for update to authenticated
  using (id = auth.uid() and activo) with check (id = auth.uid());
create policy perfiles_general on public.perfiles for all to authenticated
  using (public.es_general()) with check (public.es_general());

create policy invitaciones_general on public.invitaciones for all to authenticated
  using (public.es_general()) with check (public.es_general());

-- Puntos, actividades y reclamos: los cargan general, coordinadores y referentes en sus circuitos.
-- El with check impide mover una fila a un circuito ajeno. Borrar: coordinadores, o el referente
-- lo que cargó él mismo.
create policy puntos_leer on public.puntos for select to authenticated using (public.puedo_circuito(circuito));
create policy puntos_alta on public.puntos for insert to authenticated with check (public.puedo_circuito(circuito));
create policy puntos_editar on public.puntos for update to authenticated
  using (public.puedo_circuito(circuito)) with check (public.puedo_circuito(circuito));
create policy puntos_borrar on public.puntos for delete to authenticated
  using (public.coordino_circuito(circuito) or (public.puedo_circuito(circuito) and creado_por = auth.uid()));

create policy actividades_leer on public.actividades for select to authenticated using (public.puedo_circuito(circuito));
create policy actividades_alta on public.actividades for insert to authenticated with check (public.puedo_circuito(circuito));
create policy actividades_editar on public.actividades for update to authenticated
  using (public.puedo_circuito(circuito)) with check (public.puedo_circuito(circuito));
create policy actividades_borrar on public.actividades for delete to authenticated
  using (public.coordino_circuito(circuito) or (public.puedo_circuito(circuito) and creado_por = auth.uid()));

create policy reclamos_leer on public.reclamos for select to authenticated using (public.puedo_circuito(circuito));
create policy reclamos_alta on public.reclamos for insert to authenticated with check (public.puedo_circuito(circuito));
create policy reclamos_editar on public.reclamos for update to authenticated
  using (public.puedo_circuito(circuito)) with check (public.puedo_circuito(circuito));
create policy reclamos_borrar on public.reclamos for delete to authenticated
  using (public.coordino_circuito(circuito) or (public.puedo_circuito(circuito) and creado_por = auth.uid()));

-- Referentes: los ven quienes trabajan el circuito; los editan los coordinadores.
create policy referentes_leer on public.referentes for select to authenticated using (public.puedo_circuito(circuito));
create policy referentes_editar on public.referentes for all to authenticated
  using (public.coordino_circuito(circuito)) with check (public.coordino_circuito(circuito));

-- Etapa electoral: general y coordinadores de circuito. Un fiscal sin escuela (sin circuito) solo lo ve
-- el general, porque coordino_circuito(null) es falso.
create policy escuelas_coordinar on public.escuelas for all to authenticated
  using (public.coordino_circuito(circuito)) with check (public.coordino_circuito(circuito));
create policy fiscales_coordinar on public.fiscales for all to authenticated
  using (public.es_general() or public.coordino_circuito(circuito))
  with check (public.es_general() or public.coordino_circuito(circuito));

-- Teléfonos: solo el coordinador general.
create policy contactos_general on public.contactos_privados for all to authenticated
  using (public.es_general()) with check (public.es_general());

-- ---------- Números agregados por circuito ----------
-- Única puerta del lector a los datos de trabajo: solo cantidades por circuito, nunca filas ni nombres.
-- La usan todos los roles para el tablero semanal (los 14 circuitos, sin importar los asignados).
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
  actividades_vencidas        int,      -- planificadas con fecha pasada
  puertas_semana              int,
  contactos_semana            int,
  reclamos_abiertos           int,      -- Relevado o En gestión
  reclamos_abiertos_30        int,      -- abiertos hace más de 30 días
  reclamos_resueltos_mes      int,
  apoyan_30                   int,      -- termómetro: actividades hechas en los últimos 30 días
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
      where a.circuito = c.numero and a.estado = 'Hecha' and a.fecha > h.hoy - 30 and a.fecha <= h.hoy),
    (select coalesce(sum(a.indecisos), 0)::int from public.actividades a
      where a.circuito = c.numero and a.estado = 'Hecha' and a.fecha > h.hoy - 30 and a.fecha <= h.hoy),
    (select coalesce(sum(a.no_apoyan), 0)::int from public.actividades a
      where a.circuito = c.numero and a.estado = 'Hecha' and a.fecha > h.hoy - 30 and a.fecha <= h.hoy)
  from public.circuitos c, h
  where public.tengo_perfil()
  order by c.numero
$$;

-- ---------- Accesos de los roles de Supabase ----------
-- anon no tiene ninguna política, así que no ve nada; igual se le quita la ejecución de funciones.
revoke execute on function public.resumen_circuitos() from public, anon;
grant execute on function public.resumen_circuitos() to authenticated;
