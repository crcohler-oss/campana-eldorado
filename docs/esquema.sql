-- Esquema inicial para Supabase (Postgres). Punto de partida: Claude Code debe revisarlo,
-- pasarlo a migraciones y escribir tests de las políticas RLS por rol.

create extension if not exists postgis;

-- ---------- Catálogos ----------
create table circuitos (
  numero      int primary key,
  color       text not null,
  centro_fx   real, centro_fy real,
  poligonos   jsonb,               -- fase 1: fracciones del plano; fase 2: reemplazar por geom
  geom        geometry(MultiPolygon, 4326)
);

create table barrios (
  numero      text primary key,    -- '42B' existe
  nombre      text not null,
  circuito    int not null references circuitos(numero),
  etiquetas   jsonb,               -- [[fx,fy],...]
  geom        geometry(MultiPolygon, 4326)
);

-- ---------- Usuarios y roles ----------
create type rol_t as enum ('coordinador_general','coordinador_circuito','referente','lector');

create table perfiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  nombre      text not null,
  rol         rol_t not null default 'lector',
  circuitos   int[] not null default '{}',   -- para coordinador_circuito y referente
  activo      boolean not null default true,
  creado_en   timestamptz not null default now()
);

create or replace function mi_rol() returns rol_t language sql stable security definer as
$$ select rol from perfiles where id = auth.uid() and activo $$;

create or replace function puedo_circuito(c int) returns boolean language sql stable security definer as
$$ select exists(select 1 from perfiles p where p.id = auth.uid() and p.activo
     and (p.rol = 'coordinador_general' or c = any(p.circuitos) or (p.rol = 'lector'))) $$;

-- ---------- Columnas comunes ----------
-- Cada tabla de trabajo lleva: circuito, barrio, creado_por, creado_en, actualizado_por, actualizado_en

create table puntos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('ref','obra','floja','vot','fuerte','reclamo','escuela','aliado','evento')),
  nombre text, barrio text references barrios(numero), circuito int not null references circuitos(numero),
  intensidad int not null default 3 check (intensidad between 1 and 5),
  votantes int, contacto text, notas text,
  fx real, fy real,                 -- fase 1
  ubicacion geometry(Point, 4326),  -- fase 2
  creado_por uuid default auth.uid(), creado_en timestamptz default now(),
  actualizado_por uuid, actualizado_en timestamptz
);

create table referentes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null, barrio text references barrios(numero), circuito int not null references circuitos(numero),
  manzanas text, familias int, compromiso text check (compromiso in ('Alto','Medio','Bajo')),
  telefono text, consentimiento_fecha date,   -- teléfono solo si hay consentimiento
  responsable uuid references perfiles(id), ultimo_contacto date, notas text,
  creado_por uuid default auth.uid(), creado_en timestamptz default now(),
  actualizado_por uuid, actualizado_en timestamptz
);

create table actividades (
  id uuid primary key default gen_random_uuid(),
  fecha date not null, hora time,
  tipo text check (tipo in ('Timbreo','Reunión con vecinos','Visita a referente','Acto / evento','Recorrida','Otro')),
  estado text not null default 'Planificada' check (estado in ('Planificada','Hecha','Suspendida')),
  barrio text references barrios(numero), circuito int not null references circuitos(numero),
  responsable uuid references perfiles(id),
  puertas int, contactos int,
  apoyan int, indecisos int, no_apoyan int,   -- solo cantidades: nunca personas
  pedidos text, notas text,
  creado_por uuid default auth.uid(), creado_en timestamptz default now(),
  actualizado_por uuid, actualizado_en timestamptz
);

create table reclamos (
  id uuid primary key default gen_random_uuid(),
  fecha date not null, tema text, barrio text references barrios(numero), circuito int not null references circuitos(numero),
  descripcion text not null, planteado_por text,
  estado text not null default 'Relevado' check (estado in ('Relevado','En gestión','Resuelto','Sin solución por ahora')),
  responsable uuid references perfiles(id), respuesta text, fecha_resolucion date,
  creado_por uuid default auth.uid(), creado_en timestamptz default now(),
  actualizado_por uuid, actualizado_en timestamptz
);

-- Etapa electoral
create table escuelas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null, direccion text, circuito int not null references circuitos(numero),
  mesas int, electores int, fiscal_general text, notas text,
  creado_por uuid default auth.uid(), creado_en timestamptz default now()
);

create table fiscales (
  id uuid primary key default gen_random_uuid(),
  nombre text not null, escuela uuid references escuelas(id), mesa text,
  rol text check (rol in ('Fiscal de mesa','Fiscal general','Suplente')),
  telefono text, consentimiento_fecha date,
  capacitado boolean default false, confirmado boolean default false,
  llego boolean, acta_cargada boolean, notas text,
  creado_por uuid default auth.uid(), creado_en timestamptz default now()
);

create table config (
  clave text primary key, valor jsonb not null
);
insert into config values ('etapa_electoral','false'),
  ('pesos_prioridad','{"floja":2,"votantes":1,"reclamo":1,"ref_sin_contacto":1.5,"sin_referentes":3,"indecisos":4,"rechazo":2,"actividad_hecha":-2}');

-- ---------- RLS (ejemplo para una tabla; replicar en todas las de trabajo) ----------
alter table referentes enable row level security;

create policy ref_select on referentes for select
  using (puedo_circuito(circuito));
create policy ref_write on referentes for all
  using (mi_rol() in ('coordinador_general','coordinador_circuito') and puedo_circuito(circuito))
  with check (mi_rol() in ('coordinador_general','coordinador_circuito') and puedo_circuito(circuito));

-- Los referentes no ven teléfonos: exponer una vista sin la columna telefono para ese rol,
-- o usar column-level privileges. Resolverlo y testearlo.

-- actividades / reclamos / puntos: el rol 'referente' también puede insertar y editar en sus circuitos.
-- config: lectura para todos los perfiles activos, escritura solo coordinador_general.
-- Trigger genérico para actualizado_por / actualizado_en en cada update.
