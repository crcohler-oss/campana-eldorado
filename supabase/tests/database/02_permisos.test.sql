-- Permisos por rol (RLS). Cada bloque se hace pasar por un usuario y comprueba qué ve y qué puede hacer.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(74);

-- ---------- Ayudas ----------
-- Actuar como un usuario (rol authenticated de Supabase) o como visitante sin sesión (anon).
create function pg_temp.como(uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true)
$$;
create function pg_temp.como_anon() returns void language sql as $$
  select set_config('role', 'anon', true), set_config('request.jwt.claims', '{"role":"anon"}', true)
$$;
create function pg_temp.como_sistema() returns void language sql as $$
  select set_config('role', 'postgres', true), set_config('request.jwt.claims', '', true)
$$;
-- Ejecuta una sentencia y devuelve cuántas filas afectó (RLS hace que un update ajeno afecte 0).
create function pg_temp.filas(sentencia text) returns int language plpgsql as $$
declare n int;
begin
  execute sentencia;
  get diagnostics n = row_count;
  return n;
end $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

-- ---------- Usuarios ----------
-- g: coordinador general · c: coordinador de circuitos 1 y 2 · r: referente del circuito 1
-- l: lector · x: entró sin invitación · b: coordinador dado de baja
insert into invitaciones (email, nombre, rol, circuitos) values
  ('g@prueba.local', 'Gral', 'coordinador_general', '{}'),
  ('c@prueba.local', 'Coord', 'coordinador_circuito', '{1,2}'),
  ('r@prueba.local', 'Refe', 'referente', '{1}'),
  ('l@prueba.local', 'Lect', 'lector', '{}'),
  ('b@prueba.local', 'Baja', 'coordinador_circuito', '{1}');
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'G@Prueba.local'),
  ('00000000-0000-0000-0000-00000000000c', 'c@prueba.local'),
  ('00000000-0000-0000-0000-00000000000e', 'r@prueba.local'),
  ('00000000-0000-0000-0000-00000000000f', 'l@prueba.local'),
  ('00000000-0000-0000-0000-0000000000b0', 'b@prueba.local'),
  ('00000000-0000-0000-0000-0000000000ff', 'x@prueba.local');
update perfiles set activo = false where id = '00000000-0000-0000-0000-0000000000b0';

-- ---------- Datos: uno en el circuito 1 y otro en el 3 de cada cosa ----------
insert into puntos (tipo, circuito, fx, fy, intensidad) values ('floja', 1, .2, .3, 4), ('floja', 3, .3, .4, 2);
insert into referentes (nombre, circuito, ultimo_contacto) values ('Ref Uno', 1, current_date), ('Ref Tres', 3, null);
insert into contactos_privados (referente, telefono, consentimiento_fecha)
  select id, '3751-000' || circuito, current_date from referentes;
insert into actividades (fecha, circuito, estado, apoyan, indecisos, no_apoyan, puertas)
  values (hoy_ar(), 1, 'Hecha', 5, 3, 2, 40), (hoy_ar(), 3, 'Hecha', 1, 1, 1, 10);
insert into reclamos (fecha, circuito, descripcion) values (current_date, 1, 'Cuneta'), (current_date, 3, 'Luz');
insert into escuelas (nombre, circuito, mesas) values ('Escuela Uno', 1, 5), ('Escuela Tres', 3, 4);
insert into fiscales (nombre, escuela) select 'Fiscal ' || nombre, id from escuelas;
insert into fiscales (nombre) values ('Fiscal sin escuela');

-- ---------- Invitaciones ----------
select is((select rol from perfiles where id = '00000000-0000-0000-0000-00000000000c'), 'coordinador_circuito',
  'invitación: el perfil se crea con el rol invitado');
select is((select circuitos from perfiles where id = '00000000-0000-0000-0000-00000000000c'), '{1,2}'::int[],
  'invitación: con sus circuitos');
select is((select email from perfiles where id = '00000000-0000-0000-0000-00000000000a'), 'g@prueba.local',
  'invitación: el perfil guarda el email');
select ok((select usada_en is not null from invitaciones where email = 'g@prueba.local'),
  'invitación: el email no distingue mayúsculas y queda marcada como usada');
select ok(not exists (select 1 from perfiles where id = '00000000-0000-0000-0000-0000000000ff'),
  'sin invitación no hay perfil');
insert into invitaciones (email, nombre, rol) values ('x@prueba.local', 'Tarde', 'lector');
select ok(exists (select 1 from perfiles where id = '00000000-0000-0000-0000-0000000000ff'),
  'invitación cargada después de que el usuario entró: se aplica igual');
delete from perfiles where id = '00000000-0000-0000-0000-0000000000ff';

-- ---------- Coordinador general ----------
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select is((select count(*)::int from puntos), 2, 'general: ve todos los puntos');
select is((select count(*)::int from referentes), 2, 'general: ve todos los referentes');
select is((select count(*)::int from contactos_privados), 2, 'general: ve los teléfonos');
select is((select count(*)::int from fiscales), 3, 'general: ve todos los fiscales, también sin escuela');
select is((select count(*)::int from perfiles), 5, 'general: ve todos los perfiles');
select is((select count(*)::int from invitaciones), 6, 'general: ve las invitaciones');
select is(pg_temp.filas($$update config set valor = 'true' where clave = 'etapa_electoral'$$), 1,
  'general: cambia ajustes');
select is(pg_temp.filas($$update perfiles set circuitos = '{1,2,3}'
  where id = '00000000-0000-0000-0000-00000000000c'$$), 1, 'general: asigna circuitos');
select lives_ok($$insert into invitaciones (email, nombre, rol, circuitos)
  values ('nuevo@prueba.local', 'Nuevo', 'referente', '{4}')$$, 'general: invita');
select throws_ok($$update perfiles set rol = 'lector' where id = '00000000-0000-0000-0000-00000000000a'$$,
  '23514', null, 'general: no puede dejar el sistema sin coordinador general');
select is((select count(*)::int from resumen_circuitos()), 14, 'general: resumen de los 14 circuitos');
select pg_temp.como_sistema();
update perfiles set circuitos = '{1,2}' where id = '00000000-0000-0000-0000-00000000000c';

-- ---------- Coordinador de circuito (1 y 2) ----------
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select is((select count(*)::int from puntos), 1, 'coordinador: ve puntos solo de sus circuitos');
select is((select count(*)::int from referentes), 1, 'coordinador: ve referentes solo de sus circuitos');
select is((select count(*)::int from contactos_privados), 0, 'coordinador: NO ve teléfonos');
select is((select count(*)::int from escuelas), 1, 'coordinador: ve escuelas de sus circuitos');
select is((select count(*)::int from fiscales), 1, 'coordinador: ve fiscales de sus circuitos (no los sin escuela)');
select is((select count(*)::int from perfiles), 1, 'coordinador: ve solo su perfil');
select is((select count(*)::int from invitaciones), 0, 'coordinador: no ve invitaciones');
select lives_ok($$insert into reclamos (fecha, circuito, descripcion) values (current_date, 2, 'Agua')$$,
  'coordinador: carga reclamos en su circuito');
select throws_ok($$insert into reclamos (fecha, circuito, descripcion) values (current_date, 3, 'Agua')$$,
  '42501', null, 'coordinador: no carga en un circuito ajeno');
select throws_ok($$update puntos set circuito = 3, barrio = null where circuito = 1$$,
  '42501', null, 'coordinador: no puede mover un punto a un circuito ajeno');
select is(pg_temp.filas($$update referentes set notas = 'x' where nombre = 'Ref Tres'$$), 0,
  'coordinador: no edita referentes de otros circuitos');
select is(pg_temp.filas($$update referentes set notas = 'ok' where nombre = 'Ref Uno'$$), 1,
  'coordinador: edita referentes de su circuito');
select throws_ok($$insert into contactos_privados (referente, telefono, consentimiento_fecha)
  select id, '1', current_date from referentes where nombre = 'Ref Uno'$$,
  '42501', null, 'coordinador: no carga teléfonos');
select is(pg_temp.filas($$update config set valor = 'false' where clave = 'etapa_electoral'$$), 0,
  'coordinador: no cambia ajustes');
select throws_ok($$update perfiles set circuitos = '{1,2,3}' where id = auth.uid()$$,
  '42501', null, 'coordinador: no se asigna circuitos');
select is(pg_temp.filas($$update perfiles set nombre = 'Coordi' where id = auth.uid()$$), 1,
  'coordinador: cambia su nombre');
select is((select count(*)::int from resumen_circuitos()), 14, 'coordinador: resumen de los 14 circuitos');
select pg_temp.como_sistema();

-- ---------- Referente (circuito 1) ----------
select pg_temp.como('00000000-0000-0000-0000-00000000000e');
select is((select count(*)::int from puntos), 1, 'referente: ve puntos solo de su circuito');
select is((select count(*)::int from referentes), 1, 'referente: ve los referentes de su circuito');
select is((select count(*)::int from contactos_privados), 0, 'referente: NO ve teléfonos');
select is((select count(*)::int from escuelas), 0, 'referente: no ve escuelas');
select is((select count(*)::int from fiscales), 0, 'referente: no ve fiscales');
select throws_ok($$insert into referentes (nombre, circuito) values ('Otro', 1)$$,
  '42501', null, 'referente: no da de alta referentes');
select is(pg_temp.filas($$update referentes set notas = 'x'$$), 0, 'referente: no edita referentes');
select lives_ok($$insert into actividades (fecha, circuito, estado, notas)
  values (current_date, 1, 'Planificada', 'mía')$$, 'referente: carga actividades en su circuito');
select throws_ok($$insert into actividades (fecha, circuito) values (current_date, 2)$$,
  '42501', null, 'referente: no carga en otro circuito');
select lives_ok($$insert into puntos (tipo, circuito, fx, fy) values ('reclamo', 1, .21, .31)$$,
  'referente: carga puntos en su circuito');
select lives_ok($$insert into reclamos (fecha, circuito, descripcion) values (current_date, 1, 'Basura')$$,
  'referente: carga reclamos en su circuito');
select is(pg_temp.filas($$delete from actividades where notas = 'mía'$$), 1,
  'referente: borra lo que cargó');
select is(pg_temp.filas($$delete from actividades$$), 0, 'referente: no borra lo que cargaron otros');
select is((select count(*)::int from resumen_circuitos()), 14, 'referente: resumen de los 14 circuitos');
select is((select count(*)::int from nombres_equipo()), 5, 'referente: ve los nombres del equipo');
select is(pg_get_function_result('public.nombres_equipo'::regproc), 'TABLE(id uuid, nombre text, activo boolean)',
  'nombres_equipo devuelve solo id, nombre y activo (sin email)');
select pg_temp.como_sistema();

-- ---------- Lector ----------
select pg_temp.como('00000000-0000-0000-0000-00000000000f');
select is((select count(*)::int from puntos), 0, 'lector: no ve puntos');
select is((select count(*)::int from nombres_equipo()), 0, 'lector: no ve nombres del equipo');
select is((select count(*)::int from referentes), 0, 'lector: no ve referentes');
select is((select count(*)::int from actividades), 0, 'lector: no ve actividades');
select is((select count(*)::int from reclamos), 0, 'lector: no ve reclamos');
select is((select count(*)::int from contactos_privados), 0, 'lector: no ve teléfonos');
select is((select count(*)::int from escuelas) + (select count(*)::int from fiscales), 0,
  'lector: no ve escuelas ni fiscales');
select is((select count(*)::int from circuitos), 14, 'lector: ve el catálogo de circuitos');
select is((select count(*)::int from barrios), 100, 'lector: ve el catálogo de barrios');
select throws_ok($$insert into puntos (tipo, circuito, fx, fy) values ('ref', 1, .5, .5)$$,
  '42501', null, 'lector: no carga nada');
select is((select apoyan_30 || '/' || indecisos_30 || '/' || no_apoyan_30 from resumen_circuitos() where circuito = 1),
  '5/3/2', 'lector: ve el termómetro agregado');
select is((select puertas_semana from resumen_circuitos() where circuito = 1), 40, 'lector: ve puertas de la semana');
select is((select actividades_hechas_semana || '/' || actividades_semana from resumen_circuitos() where circuito = 1),
  '1/1', 'lector: ve actividades hechas / de la semana');
select is((select referentes_total || '/' || referentes_activos || '/' || referentes_para_llamar
           from resumen_circuitos() where circuito = 3), '1/0/1', 'lector: ve conteos de referentes');
select is((select (puntos_por_tipo -> 'floja' ->> 'intensidad')::int from resumen_circuitos() where circuito = 1),
  4, 'lector: ve intensidad agregada por tipo');
select is((select reclamos_abiertos from resumen_circuitos() where circuito = 1), 2,
  'lector: ve reclamos abiertos (incluye los cargados por otros roles)');
select pg_temp.como_sistema();

-- ---------- Sin invitación, dado de baja y visitante ----------
select pg_temp.como('00000000-0000-0000-0000-0000000000ff');
select is((select count(*)::int from circuitos), 0, 'sin invitación: no ve ni el catálogo');
select is((select count(*)::int from resumen_circuitos()), 0, 'sin invitación: no ve el resumen');
select throws_ok($$insert into reclamos (fecha, circuito, descripcion) values (current_date, 1, 'x')$$,
  '42501', null, 'sin invitación: no carga nada');
select pg_temp.como_sistema();

select pg_temp.como('00000000-0000-0000-0000-0000000000b0');
select is((select count(*)::int from puntos), 0, 'dado de baja: no ve puntos de su circuito');
select is((select count(*)::int from resumen_circuitos()), 0, 'dado de baja: no ve el resumen');
select is(pg_temp.filas($$update perfiles set activo = true where id = auth.uid()$$), 0,
  'dado de baja: no se reactiva solo');
select pg_temp.como_sistema();

select pg_temp.como_anon();
select is((select count(*)::int from circuitos) + (select count(*)::int from puntos), 0,
  'visitante: no ve nada');
select throws_ok($$select * from resumen_circuitos()$$, '42501', null, 'visitante: no puede pedir el resumen');
select pg_temp.como_sistema();

select * from finish();
rollback;
