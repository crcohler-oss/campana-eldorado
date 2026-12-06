-- Cálculos de resumen_circuitos(): semana, termómetro de 30 días, referentes y reclamos.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(10);

insert into invitaciones (email, nombre, rol) values ('g@prueba.local', 'Gral', 'coordinador_general');
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'g@prueba.local');
select set_config('role', 'authenticated', true),
       set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

-- Termómetro: cuenta hechas de hoy a hace 30 días inclusive; no las de hace 31 ni las planificadas.
insert into actividades (fecha, circuito, estado, apoyan, indecisos, no_apoyan) values
  (hoy_ar(), 1, 'Hecha', 1, 0, 0),
  (hoy_ar() - 30, 1, 'Hecha', 10, 0, 0),
  (hoy_ar() - 31, 1, 'Hecha', 100, 0, 0),
  (hoy_ar(), 1, 'Planificada', 1000, 0, 0);
select is((select apoyan_30 from resumen_circuitos() where circuito = 1), 11, 'termómetro: últimos 30 días inclusive');

-- Semana de lunes a domingo.
insert into actividades (fecha, circuito, estado, puertas) values
  (date_trunc('week', hoy_ar())::date, 2, 'Hecha', 5),
  (date_trunc('week', hoy_ar())::date + 6, 2, 'Planificada', null),
  (date_trunc('week', hoy_ar())::date + 3, 2, 'Suspendida', null),
  (date_trunc('week', hoy_ar())::date - 1, 2, 'Hecha', 50);
select is((select actividades_hechas_semana from resumen_circuitos() where circuito = 2), 1, 'semana: hechas');
select is((select actividades_semana from resumen_circuitos() where circuito = 2), 2, 'semana: total sin suspendidas');
select is((select puertas_semana from resumen_circuitos() where circuito = 2), 5, 'semana: puertas solo de esta semana');
select is((select actividades_vencidas from resumen_circuitos() where circuito = 2),
  (case when date_trunc('week', hoy_ar())::date + 6 < hoy_ar() then 1 else 0 end), 'vencidas: planificadas con fecha pasada');

-- Referentes: activos hasta 15 días, para llamar más de 15 o nunca.
insert into referentes (nombre, circuito, ultimo_contacto, familias) values
  ('A', 3, hoy_ar() - 15, 10), ('B', 3, hoy_ar() - 16, 5), ('C', 3, null, null);
select is((select referentes_activos || '/' || referentes_para_llamar || '/' || familias
  from resumen_circuitos() where circuito = 3), '1/2/15', 'referentes: activos, para llamar y familias');

-- Reclamos: abiertos, abiertos +30 días y resueltos este mes.
insert into reclamos (fecha, circuito, descripcion, estado, fecha_resolucion) values
  (hoy_ar(), 4, 'a', 'Relevado', null),
  (hoy_ar() - 31, 4, 'b', 'En gestión', null),
  (hoy_ar() - 40, 4, 'c', 'Resuelto', hoy_ar()),
  (hoy_ar() - 40, 4, 'd', 'Sin solución por ahora', null);
select is((select reclamos_abiertos from resumen_circuitos() where circuito = 4), 2, 'reclamos abiertos');
select is((select reclamos_abiertos_30 from resumen_circuitos() where circuito = 4), 1, 'reclamos abiertos +30 días');
select is((select reclamos_resueltos_mes from resumen_circuitos() where circuito = 4), 1, 'resueltos este mes');

select is((select count(*)::int from resumen_circuitos() where puntos_por_tipo = '{}'::jsonb), 14,
  'sin puntos, puntos_por_tipo vacío');

select * from finish();
rollback;
