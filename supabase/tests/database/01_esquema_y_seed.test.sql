-- Esquema, carga inicial y reglas de datos. Correr con `npm run test:db` (Supabase local)
-- o `npm run test:db:local` (Postgres sin Docker, ver scripts/test_db_local.sh).
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(31);

-- ---------- Seed ----------
select is((select count(*)::int from circuitos), 14, '14 circuitos');
select is((select count(*)::int from barrios), 100, '100 barrios');
select is((select count(distinct circuito)::int from barrios), 14, 'todos los circuitos tienen barrios');
select is((select circuito from barrios where numero = '42B'), (select circuito from barrios where numero = '42'),
  '42B está en el mismo circuito que 42');
select is((select etiquetas from barrios where numero = '8'), '[]'::jsonb, 'barrio 8 sin etiqueta en el plano');
select ok((select bool_and(jsonb_array_length(poligonos) > 0) from circuitos), 'cada circuito tiene contorno');
select is((select valor from config where clave = 'etapa_electoral'), 'false'::jsonb, 'etapa electoral apagada');
select is((select (valor->>'indecisos')::numeric from config where clave = 'pesos_prioridad'), 4::numeric,
  'pesos de prioridad cargados');

-- ---------- RLS activado en todas las tablas de public ----------
select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
      and c.relname <> 'spatial_ref_sys'),
  0, 'todas las tablas tienen RLS activado');

-- ---------- Auditoría en todas las tablas ----------
select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and c.relname <> 'spatial_ref_sys'
      and (select count(*) from information_schema.columns k
            where k.table_schema = 'public' and k.table_name = c.relname
              and k.column_name in ('creado_por','creado_en','actualizado_por','actualizado_en')) <> 4),
  0, 'todas las tablas tienen las 4 columnas de auditoría');

-- ---------- Circuito a partir del barrio ----------
insert into reclamos (fecha, descripcion, barrio) values (current_date, 'Prueba', '42B');
select is((select circuito from reclamos where descripcion = 'Prueba'),
  (select circuito from barrios where numero = '42B'), 'el circuito se completa con el barrio');

select throws_ok(
  $$insert into reclamos (fecha, descripcion, barrio, circuito)
    values (current_date, 'x', '1', (select circuito from barrios where numero = '1') % 14 + 1)$$,
  '23514', null, 'rechaza barrio y circuito que no coinciden');
select throws_ok($$insert into reclamos (fecha, descripcion, barrio) values (current_date, 'x', '999')$$,
  '23503', null, 'rechaza barrio inexistente');
select throws_ok($$insert into reclamos (fecha, descripcion) values (current_date, 'x')$$,
  '23502', null, 'sin barrio, el circuito es obligatorio');

-- ---------- Consentimiento para datos personales ----------
insert into referentes (nombre, circuito) values ('Ana', 1);
select throws_ok($$insert into contactos_privados (referente, telefono)
  values ((select id from referentes where nombre = 'Ana'), '3751-000000')$$,
  '23502', null, 'teléfono sin consentimiento rechazado');
select lives_ok($$insert into contactos_privados (referente, telefono, consentimiento_fecha)
  values ((select id from referentes where nombre = 'Ana'), '3751-000000', current_date)$$,
  'teléfono con consentimiento');
select throws_ok($$insert into contactos_privados (telefono, consentimiento_fecha) values ('1', current_date)$$,
  '23514', null, 'un teléfono tiene que ser de una persona o punto');
select throws_ok($$insert into reclamos (fecha, descripcion, circuito, planteado_por)
  values (current_date, 'x', 1, 'Carla')$$, '23514', null, 'reclamo: quién lo planteó sin consentimiento rechazado');
select is(
  (select count(*)::int from information_schema.columns
    where table_schema = 'public' and table_name <> 'contactos_privados'
      and column_name in ('telefono', 'contacto')),
  0, 'no hay teléfonos fuera de contactos_privados');

-- ---------- Termómetro: solo cantidades ----------
select is(
  (select array_agg(column_name::text order by column_name) from information_schema.columns
    where table_schema = 'public' and table_name = 'actividades'
      and column_name in ('apoyan','indecisos','no_apoyan')
      and data_type = 'integer'),
  array['apoyan','indecisos','no_apoyan'], 'el termómetro son columnas enteras');
select throws_ok($$insert into actividades (fecha, circuito, apoyan) values (current_date, 1, -1)$$,
  '23514', null, 'cantidades negativas rechazadas');

-- ---------- Puntos ----------
select throws_ok($$insert into puntos (tipo, circuito, fx, fy) values ('ref', 1, 1.2, .5)$$,
  '23514', null, 'punto fuera del plano rechazado');
select throws_ok($$insert into puntos (tipo, circuito) values ('ref', 1)$$,
  '23514', null, 'punto sin ubicación rechazado');
select throws_ok($$insert into puntos (tipo, circuito, fx, fy, intensidad) values ('ref', 1, .5, .5, 6)$$,
  '23514', null, 'intensidad fuera de 1..5 rechazada');

-- ---------- Fiscales heredan el circuito de la escuela ----------
insert into escuelas (nombre, circuito) values ('Escuela de prueba', 3);
insert into fiscales (nombre, escuela) values ('Dora', (select id from escuelas where nombre = 'Escuela de prueba'));
select is((select circuito from fiscales where nombre = 'Dora'), 3, 'el fiscal toma el circuito de su escuela');
update escuelas set circuito = 5 where nombre = 'Escuela de prueba';
select is((select circuito from fiscales where nombre = 'Dora'), 5, 'si la escuela cambia de circuito, el fiscal también');

-- ---------- Auditoría ----------
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'a@prueba.local');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1"}', true);
insert into actividades (fecha, circuito, creado_por, creado_en)
  values (current_date, 2, '00000000-0000-0000-0000-0000000000ff', '2000-01-01');
select is((select creado_por from actividades where circuito = 2),
  '00000000-0000-0000-0000-0000000000a1'::uuid, 'creado_por es el usuario, no lo que se mande');
select ok((select creado_en > '2001-01-01' from actividades where circuito = 2), 'creado_en lo pone la base');
update actividades set puertas = 10, creado_por = null where circuito = 2;
select is((select creado_por from actividades where circuito = 2),
  '00000000-0000-0000-0000-0000000000a1'::uuid, 'la autoría no se puede pisar');
select is((select actualizado_por from actividades where circuito = 2),
  '00000000-0000-0000-0000-0000000000a1'::uuid, 'actualizado_por se completa');

-- ---------- Perfiles ----------
select throws_ok($$insert into perfiles (id, nombre, rol, circuitos)
  values ('00000000-0000-0000-0000-0000000000a1', 'Ana', 'coordinador_circuito', '{99}')$$,
  '23503', null, 'perfil con circuito inexistente rechazado');

select * from finish();
rollback;
