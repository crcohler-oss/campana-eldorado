# Decisiones tomadas

Registro de decisiones que cambian o completan `docs/ESPECIFICACION.md` y `docs/esquema.sql`.
Las marcadas **(provisoria)** se tomaron por defecto y conviene confirmarlas con el equipo.

## Esquema de base (etapa 1)

`docs/esquema.sql` queda como referencia histórica. La base real son las migraciones de
`supabase/migrations/`. Cambios respecto del esquema original:

1. **Auditoría en todas las tablas**, también en catálogos, perfiles, escuelas, fiscales y config. La completa
   el trigger `auditar()`: `creado_por` = usuario que inserta (no lo que mande el cliente) y la autoría
   original no se puede pisar en un update.
2. **Consentimiento obligatorio en la base**: un teléfono o contacto sin `consentimiento_fecha` se rechaza.
   - `referentes.telefono`, `fiscales.telefono`, `puntos.contacto`.
   - `reclamos.planteado_por` exige `planteado_consentimiento_fecha` (el esquema original no lo tenía).
3. **El circuito se completa con el barrio**, y si vienen los dos y no coinciden, se rechaza.
4. **`fiscales.circuito`** nuevo, copiado de la escuela, para poder aplicar permisos por circuito. Si la
   escuela cambia de circuito, sus fiscales la siguen. Un fiscal sin escuela queda sin circuito y, con los
   permisos de la etapa 2, solo lo ve el coordinador general.
5. **Responsables**: `responsable` (uuid de un perfil, opcional) + `responsable_nombre` (texto) para gente del
   equipo que no tiene cuenta. **(provisoria)**
6. **Validaciones**: cantidades no negativas, intensidad 1–5, puntos dentro del plano (0..1), números de
   barrio con formato `42` / `42B`, circuitos de un perfil existentes, y coordinador de circuito o referente
   con al menos un circuito asignado.
7. **PostGIS en el esquema `extensions`**, como recomienda Supabase.
8. **RLS activado en todas las tablas y sin políticas** hasta la etapa 2: mientras tanto nadie, salvo
   `service_role`, puede leer ni escribir.
9. **Resultados históricos** (módulo del prototipo) no se migra: la especificación §8 lo deja fuera.

## Pendientes para la etapa 2 (permisos)

Problemas del esquema original que se resuelven con las políticas y sus tests:

- `mi_rol()` y `puedo_circuito()` eran `security definer` sin `search_path` fijo. Se van a declarar con
  `set search_path = ''`.
- `puedo_circuito()` daba acceso a todo al `lector`, lo que le habría mostrado teléfonos y datos uno por uno.
- `perfiles` no tenía políticas: cualquiera podría haberse cambiado el rol.

Criterios **(provisorios)** para esas políticas:

- **Lector**: ve solo números agregados del tablero (vista o función), nunca filas de referentes, reclamos ni
  puntos.
- **Teléfonos**: los ven el coordinador general y el coordinador del circuito. El referente ve los demás
  referentes de su circuito, pero sin teléfono ni contacto.

## Otras **(provisorias)**

- **Porcentajes del tablero**: fracción 0..1 sobre lo que respondió la gente:
  `indecisos / (apoyan + indecisos + no_apoyan)`. Con 32 % de indecisos, el término suma 4 × 0,32.
- **Conflictos sin señal (etapa 5)**: gana la última edición que se sincroniza y se muestra un aviso. Las altas
  nuevas nunca chocan.
- **Contornos de los circuitos 12 y 14**: se usan incompletos en la fase 1 y se redibujan en la fase 2.

## Estructura

- Los tiles se movieron de `prototipo/tiles` a `public/tiles` para que la app los sirva sin duplicarlos. El
  prototipo los toma de `../public/tiles`, así que hay que servirlo desde la raíz del repo.
