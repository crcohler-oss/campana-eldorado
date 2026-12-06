-- Tablas de trabajo: puntos del mapa, referentes, agenda, reclamos, etapa electoral y ajustes.
--
-- Reglas que se aplican en la base (no solo en la interfaz):
--  * Teléfonos y contactos viven aparte, en contactos_privados (solo los ve el coordinador general), y
--    siempre con fecha de consentimiento. Quién planteó un reclamo, también con consentimiento.
--  * El termómetro guarda únicamente cantidades por actividad; no hay ninguna columna por vecino.
--  * Si se carga un barrio, el circuito se completa solo y tiene que coincidir con el del barrio.
--  * Todas las tablas llevan auditoría y RLS activado (sin políticas hasta la etapa 2).

-- ---------- Circuito a partir del barrio ----------
create or replace function public.completar_circuito_desde_barrio()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  c int;
begin
  if new.barrio is not null then
    select b.circuito into c from public.barrios b where b.numero = new.barrio;
    if c is null then
      raise exception 'El barrio % no existe', new.barrio using errcode = 'foreign_key_violation';
    end if;
    if new.circuito is null then
      new.circuito := c;
    elsif new.circuito <> c then
      raise exception 'El barrio % es del circuito %, no del %', new.barrio, c, new.circuito
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

-- ---------- Puntos del mapa ----------
create table public.puntos (
  id                   uuid primary key default gen_random_uuid(),
  tipo                 text not null check (tipo in
                         ('ref','obra','floja','vot','fuerte','reclamo','escuela','aliado','evento')),
  nombre               text,
  barrio               text references public.barrios(numero),
  circuito             int not null references public.circuitos(numero),
  intensidad           int not null default 3 check (intensidad between 1 and 5),
  votantes             int check (votantes >= 0),           -- cantidad aproximada, nunca personas
  notas                text,
  fx                   real check (fx between 0 and 1),     -- fase 1: fracción del plano
  fy                   real check (fy between 0 and 1),
  ubicacion            extensions.geometry(Point, 4326),    -- fase 2
  creado_por           uuid,
  creado_en            timestamptz not null default now(),
  actualizado_por      uuid,
  actualizado_en       timestamptz,
  constraint puntos_con_ubicacion
    check ((fx is not null and fy is not null) or ubicacion is not null)
);
create index puntos_circuito_idx on public.puntos (circuito);

-- ---------- Referentes ----------
create table public.referentes (
  id                   uuid primary key default gen_random_uuid(),
  nombre               text not null check (length(trim(nombre)) > 0),
  barrio               text references public.barrios(numero),
  circuito             int not null references public.circuitos(numero),
  manzanas             text,
  familias             int check (familias >= 0),
  compromiso           text check (compromiso in ('Alto','Medio','Bajo')),
  consentimiento_fecha date,  -- aceptó estar en el sistema
  responsable          uuid references public.perfiles(id) on delete set null,
  responsable_nombre   text,  -- para responsables sin cuenta en el sistema
  ultimo_contacto      date,
  notas                text,
  creado_por           uuid,
  creado_en            timestamptz not null default now(),
  actualizado_por      uuid,
  actualizado_en       timestamptz
);
create index referentes_circuito_idx on public.referentes (circuito);

-- ---------- Agenda de territorio (con termómetro) ----------
create table public.actividades (
  id                   uuid primary key default gen_random_uuid(),
  fecha                date not null,
  hora                 time,
  tipo                 text check (tipo in
                         ('Timbreo','Reunión con vecinos','Visita a referente','Acto / evento','Recorrida','Otro')),
  estado               text not null default 'Planificada' check (estado in ('Planificada','Hecha','Suspendida')),
  barrio               text references public.barrios(numero),
  circuito             int not null references public.circuitos(numero),
  responsable          uuid references public.perfiles(id) on delete set null,
  responsable_nombre   text,
  puertas              int check (puertas >= 0),
  contactos            int check (contactos >= 0),
  apoyan               int check (apoyan >= 0),     -- termómetro: solo cantidades, nunca personas
  indecisos            int check (indecisos >= 0),
  no_apoyan            int check (no_apoyan >= 0),
  pedidos              text,
  notas                text,
  creado_por           uuid,
  creado_en            timestamptz not null default now(),
  actualizado_por      uuid,
  actualizado_en       timestamptz
);
create index actividades_circuito_fecha_idx on public.actividades (circuito, fecha);

-- ---------- Reclamos y compromisos ----------
create table public.reclamos (
  id                         uuid primary key default gen_random_uuid(),
  fecha                      date not null,
  tema                       text check (tema in
                               ('Calles y cunetas','Luz / alumbrado','Agua','Cloacas y desagües','Recolección',
                                'Salud','Seguridad','Social / alimentos','Transporte','Otro')),
  barrio                     text references public.barrios(numero),
  circuito                   int not null references public.circuitos(numero),
  descripcion                text not null check (length(trim(descripcion)) > 0),
  planteado_por              text,
  planteado_consentimiento_fecha date,
  estado                     text not null default 'Relevado' check (estado in
                               ('Relevado','En gestión','Resuelto','Sin solución por ahora')),
  responsable                uuid references public.perfiles(id) on delete set null,
  responsable_nombre         text,
  respuesta                  text,
  fecha_resolucion           date,
  creado_por                 uuid,
  creado_en                  timestamptz not null default now(),
  actualizado_por            uuid,
  actualizado_en             timestamptz,
  constraint reclamos_planteado_con_consentimiento
    check (planteado_por is null or planteado_consentimiento_fecha is not null)
);
create index reclamos_circuito_estado_idx on public.reclamos (circuito, estado);

-- ---------- Etapa electoral ----------
create table public.escuelas (
  id                   uuid primary key default gen_random_uuid(),
  nombre               text not null check (length(trim(nombre)) > 0),
  direccion            text,
  circuito             int not null references public.circuitos(numero),
  mesas                int check (mesas >= 0),
  electores            int check (electores >= 0),   -- padrón solo agregado
  fiscal_general       text,
  notas                text,
  creado_por           uuid,
  creado_en            timestamptz not null default now(),
  actualizado_por      uuid,
  actualizado_en       timestamptz
);
create index escuelas_circuito_idx on public.escuelas (circuito);

create table public.fiscales (
  id                   uuid primary key default gen_random_uuid(),
  nombre               text not null check (length(trim(nombre)) > 0),
  escuela              uuid references public.escuelas(id) on delete set null,
  circuito             int references public.circuitos(numero),  -- se copia de la escuela, para los permisos
  mesa                 text,
  rol                  text check (rol in ('Fiscal de mesa','Fiscal general','Suplente')),
  consentimiento_fecha date,  -- aceptó estar en el sistema
  capacitado           boolean not null default false,
  confirmado           boolean not null default false,
  llego                boolean,          -- Día D
  acta_cargada         boolean,          -- Día D
  notas                text,
  creado_por           uuid,
  creado_en            timestamptz not null default now(),
  actualizado_por      uuid,
  actualizado_en       timestamptz
);
create index fiscales_escuela_idx on public.fiscales (escuela);

create or replace function public.completar_circuito_desde_escuela()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.escuela is not null then
    select e.circuito into new.circuito from public.escuelas e where e.id = new.escuela;
  end if;
  return new;
end;
$$;

-- Si una escuela cambia de circuito, sus fiscales la siguen.
create or replace function public.propagar_circuito_escuela()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.fiscales set circuito = new.circuito where escuela = new.id;
  return null;
end;
$$;

-- ---------- Teléfonos y contactos (solo coordinador general) ----------
-- Separados de las tablas de trabajo para que los permisos sean por fila y no por columna: quien no es
-- coordinador general no puede leerlos de ninguna forma (ni con select *, ni por Realtime).
create table public.contactos_privados (
  id                   uuid primary key default gen_random_uuid(),
  referente            uuid unique references public.referentes(id) on delete cascade,
  fiscal               uuid unique references public.fiscales(id) on delete cascade,
  punto                uuid unique references public.puntos(id) on delete cascade,
  telefono             text not null check (length(trim(telefono)) > 0),
  consentimiento_fecha date not null,
  creado_por           uuid,
  creado_en            timestamptz not null default now(),
  actualizado_por      uuid,
  actualizado_en       timestamptz,
  constraint contactos_un_solo_dueno
    check (num_nonnulls(referente, fiscal, punto) = 1)
);

-- ---------- Ajustes compartidos ----------
create table public.config (
  clave                text primary key,
  valor                jsonb not null,
  creado_por           uuid,
  creado_en            timestamptz not null default now(),
  actualizado_por      uuid,
  actualizado_en       timestamptz
);

insert into public.config (clave, valor) values
  ('etapa_electoral', 'false'),
  ('pesos_prioridad', '{"floja":2,"votantes":1,"reclamo":1,"ref_sin_contacto":1.5,"sin_referentes":3,"indecisos":4,"rechazo":2,"actividad_hecha":-2}');

-- ---------- Triggers ----------
create trigger puntos_circuito before insert or update of barrio, circuito on public.puntos
  for each row execute function public.completar_circuito_desde_barrio();
create trigger referentes_circuito before insert or update of barrio, circuito on public.referentes
  for each row execute function public.completar_circuito_desde_barrio();
create trigger actividades_circuito before insert or update of barrio, circuito on public.actividades
  for each row execute function public.completar_circuito_desde_barrio();
create trigger reclamos_circuito before insert or update of barrio, circuito on public.reclamos
  for each row execute function public.completar_circuito_desde_barrio();
create trigger fiscales_circuito before insert or update of escuela, circuito on public.fiscales
  for each row execute function public.completar_circuito_desde_escuela();
create trigger escuelas_propagar_circuito after update of circuito on public.escuelas
  for each row when (old.circuito is distinct from new.circuito)
  execute function public.propagar_circuito_escuela();

create trigger puntos_auditar      before insert or update on public.puntos      for each row execute function public.auditar();
create trigger referentes_auditar  before insert or update on public.referentes  for each row execute function public.auditar();
create trigger actividades_auditar before insert or update on public.actividades for each row execute function public.auditar();
create trigger reclamos_auditar    before insert or update on public.reclamos    for each row execute function public.auditar();
create trigger escuelas_auditar    before insert or update on public.escuelas    for each row execute function public.auditar();
create trigger fiscales_auditar    before insert or update on public.fiscales    for each row execute function public.auditar();
create trigger contactos_auditar   before insert or update on public.contactos_privados for each row execute function public.auditar();
create trigger config_auditar      before insert or update on public.config      for each row execute function public.auditar();

-- ---------- RLS: cerrado hasta la etapa 2 ----------
alter table public.puntos      enable row level security;
alter table public.referentes  enable row level security;
alter table public.actividades enable row level security;
alter table public.reclamos    enable row level security;
alter table public.escuelas    enable row level security;
alter table public.fiscales    enable row level security;
alter table public.config      enable row level security;
alter table public.contactos_privados enable row level security;
