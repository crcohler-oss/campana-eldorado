-- Catálogos geográficos, perfiles de usuario y columnas de auditoría.
-- Basado en docs/esquema.sql, con las correcciones de la revisión (ver docs/DECISIONES.md).
--
-- Todas las tablas quedan con RLS activado y SIN políticas: nadie (salvo service_role) puede leer ni
-- escribir hasta que la migración de permisos (etapa 2) defina las políticas por rol.

create extension if not exists postgis with schema extensions;

-- ---------- Auditoría ----------
-- Completa creado_por / creado_en al insertar y actualizado_por / actualizado_en al modificar.
-- auth.uid() es null cuando escribe el sistema (seed, service_role); en ese caso se conserva lo que venga.
create or replace function public.auditar()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.creado_por := coalesce(auth.uid(), new.creado_por);
    new.creado_en := now();
    new.actualizado_por := null;
    new.actualizado_en := null;
  else
    -- La autoría original no se puede reescribir.
    new.creado_por := old.creado_por;
    new.creado_en := old.creado_en;
    new.actualizado_por := coalesce(auth.uid(), new.actualizado_por);
    new.actualizado_en := now();
  end if;
  return new;
end;
$$;

-- ---------- Catálogos ----------
create table public.circuitos (
  numero      int primary key check (numero between 1 and 99),
  color       text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  centro_fx   real,
  centro_fy   real,
  poligonos   jsonb,                                  -- fase 1: anillos en fracciones del plano
  geom        extensions.geometry(MultiPolygon, 4326), -- fase 2: contorno real
  creado_por      uuid,
  creado_en       timestamptz not null default now(),
  actualizado_por uuid,
  actualizado_en  timestamptz
);

create table public.barrios (
  numero      text primary key check (numero ~ '^[0-9]+[A-Z]?$'),  -- '42B' existe
  nombre      text not null,
  circuito    int not null references public.circuitos(numero),
  etiquetas   jsonb not null default '[]',            -- [[fx,fy],...]; vacío = sin etiqueta en el plano
  geom        extensions.geometry(MultiPolygon, 4326),
  creado_por      uuid,
  creado_en       timestamptz not null default now(),
  actualizado_por uuid,
  actualizado_en  timestamptz
);
create index barrios_circuito_idx on public.barrios (circuito);

create trigger circuitos_auditar before insert or update on public.circuitos
  for each row execute function public.auditar();
create trigger barrios_auditar before insert or update on public.barrios
  for each row execute function public.auditar();

alter table public.circuitos enable row level security;
alter table public.barrios enable row level security;

-- ---------- Usuarios y roles ----------
create type public.rol_t as enum ('coordinador_general', 'coordinador_circuito', 'referente', 'lector');

create table public.perfiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  nombre          text not null check (length(trim(nombre)) > 0),
  email           text,      -- copiado de la invitación; para que el coordinador general sepa quién es
  rol             public.rol_t not null default 'lector',
  circuitos       int[] not null default '{}',  -- para coordinador_circuito y referente
  activo          boolean not null default true,
  creado_por      uuid,
  creado_en       timestamptz not null default now(),
  actualizado_por uuid,
  actualizado_en  timestamptz,
  -- Un coordinador de circuito o un referente sin circuitos no podría hacer nada: se exige al menos uno.
  constraint perfiles_circuitos_segun_rol check (
    rol in ('coordinador_general', 'lector') or cardinality(circuitos) > 0
  )
);

-- Los números de circuito de un perfil tienen que existir (un array no admite foreign key).
create or replace function public.validar_circuitos_perfil()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1 from unnest(new.circuitos) c
    where not exists (select 1 from public.circuitos x where x.numero = c)
  ) then
    raise exception 'El perfil tiene circuitos que no existen: %', new.circuitos
      using errcode = 'foreign_key_violation';
  end if;
  return new;
end;
$$;

create trigger perfiles_validar_circuitos
  before insert or update of circuitos on public.perfiles
  for each row execute function public.validar_circuitos_perfil();

create trigger perfiles_auditar
  before insert or update on public.perfiles
  for each row execute function public.auditar();

alter table public.perfiles enable row level security;
