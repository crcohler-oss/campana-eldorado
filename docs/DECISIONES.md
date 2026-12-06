# Decisiones tomadas

Registro de decisiones que cambian o completan `docs/ESPECIFICACION.md` y `docs/esquema.sql`.
Las marcadas **(provisoria)** se tomaron por defecto y conviene confirmarlas con el equipo.

## Esquema de base (etapa 1)

`docs/esquema.sql` queda como referencia histórica. La base real son las migraciones de
`supabase/migrations/`. Cambios respecto del esquema original:

1. **Auditoría en todas las tablas**, también en catálogos, perfiles, escuelas, fiscales y config. La completa
   el trigger `auditar()`: `creado_por` = usuario que inserta (no lo que mande el cliente) y la autoría
   original no se puede pisar en un update.
2. **Teléfonos aparte y con consentimiento**: no hay columnas de teléfono en las tablas de trabajo. Van en
   `contactos_privados` (uno por referente, fiscal o punto), con `consentimiento_fecha` obligatoria. Esa tabla
   solo la lee el coordinador general (ver etapa 2). `reclamos.planteado_por` exige
   `planteado_consentimiento_fecha` (el esquema original no lo tenía). `referentes` y `fiscales` conservan
   `consentimiento_fecha` como constancia de que aceptaron estar en el sistema.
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

## Permisos (etapa 2)

Confirmado por el equipo (6/12/2026):

- **Lector**: ve solo números agregados. Su única puerta a los datos de trabajo es la función
  `resumen_circuitos()` (cantidades por circuito); no puede leer ninguna fila de puntos, referentes,
  actividades, reclamos, escuelas ni fiscales. Sí ve los catálogos de circuitos y barrios.
- **Teléfonos**: solo el coordinador general. Ni el coordinador de circuito ni el referente ni el lector.

La tabla completa de quién ve qué está al principio de `supabase/migrations/20261206000003_permisos.sql` y
cada fila tiene su test en `supabase/tests/database/02_permisos.test.sql`.

Correcciones al esquema original:

- `mi_rol()`, `puedo_circuito()` y las demás funciones `security definer` fijan `search_path = ''`.
- `puedo_circuito()` ya no habilita al lector.
- `perfiles` tiene políticas y un trigger: cada uno cambia solo su nombre; rol, circuitos, email y bajas solo
  los cambia el coordinador general; y no se puede dejar el sistema sin un coordinador general activo.

Otras decisiones:

- **Invitaciones**: la app es cerrada. El coordinador general carga email, nombre, rol y circuitos en
  `invitaciones`; al entrar por primera vez con el link del mail se crea el perfil. Quien entra sin invitación
  (Supabase permite pedir el link a cualquier email) queda sin perfil y no ve nada, ni siquiera el catálogo.
- **Referente**: lee los referentes de su circuito (sin teléfono) pero no los edita. Carga puntos, actividades
  y reclamos en su circuito, y borra solo lo que cargó él.
- **Escuelas y fiscales**: general y coordinadores de circuito. Un fiscal sin escuela solo lo ve el general.
- **Resumen para todos**: `resumen_circuitos()` devuelve los 14 circuitos a cualquier perfil activo, porque
  el tablero compara todos. Son solo números: no expone nombres ni filas.
- **Primer coordinador general**: se carga a mano una vez, desde el editor SQL de Supabase:
  `insert into invitaciones (email, nombre, rol) values ('...', '...', 'coordinador_general');`

## Otras **(provisorias)**

- **Porcentajes del tablero**: fracción 0..1 sobre lo que respondió la gente:
  `indecisos / (apoyan + indecisos + no_apoyan)`. Con 32 % de indecisos, el término suma 4 × 0,32.
- **Conflictos sin señal (etapa 5)**: gana la última edición que se sincroniza y se muestra un aviso. Las altas
  nuevas nunca chocan.
- **Contornos de los circuitos 12 y 14**: se usan incompletos en la fase 1 y se redibujan en la fase 2.

## Estructura

- Los tiles se movieron de `prototipo/tiles` a `public/tiles` para que la app los sirva sin duplicarlos. El
  prototipo los toma de `../public/tiles`, así que hay que servirlo desde la raíz del repo.
