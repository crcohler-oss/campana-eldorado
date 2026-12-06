# Sistema de campaña Eldorado — instrucciones para Claude Code

## Qué es
App interna (cerrada) para el equipo de campaña en Eldorado, Misiones. Organiza el trabajo territorial por los
14 circuitos electorales y sus ~100 barrios: mapa con capas de calor, referentes, agenda de territorio,
reclamos vecinales, termómetro de apoyo y un tablero semanal de prioridades.

Existe un **prototipo funcionando** en `prototipo/index.html` (un solo archivo HTML + Leaflet).
Es la referencia de comportamiento: la app nueva tiene que hacer todo lo que hace el prototipo, mejor.
La especificación completa está en `docs/ESPECIFICACION.md`. La base real son las migraciones de
`supabase/migrations/` (`docs/esquema.sql` es el borrador original). Las decisiones que cambian o completan la
especificación están en `docs/DECISIONES.md`: leelas antes de tocar la base o las reglas.

## Stack elegido
- Frontend: Vite + React + TypeScript, Tailwind. PWA instalable con funcionamiento offline (vite-plugin-pwa)
  y cola de sincronización para cargar datos sin señal en los barrios.
- Mapa: Leaflet (react-leaflet) + leaflet.heat. Fase 1 con `L.CRS.Simple` y los tiles del plano
  (`public/tiles/{z}/{x}/{y}.jpg`, tileSize 512, zooms -2..2). Fase 2: georreferenciar (ver especificación).
- Backend: Supabase (Postgres + PostGIS, Auth por email/magic link, Row Level Security, Realtime).
- Hosting: Vercel o Netlify para el frontend. Cuentas y dominio a nombre de la campaña.

## Reglas que no se negocian
1. **Nada de recursos municipales**: ni servidores, ni dominios, ni cuentas de correo, ni bases de datos del
   Municipio. Nunca importar datos de sistemas municipales.
2. **Datos personales mínimos (Ley 25.326)**: solo se registran personas que aceptaron estar en el sistema
   (referentes, voluntarios, fiscales). Guardar campo `consentimiento` con fecha. No registrar intención de
   voto individual de vecinos: el termómetro guarda **solo cantidades** por actividad. Padrón solo agregado.
3. **Permisos en la base, no solo en la UI**: toda restricción por rol se implementa con RLS en Supabase.
4. **Auditoría**: cada tabla tiene `creado_por`, `creado_en`, `actualizado_por`, `actualizado_en`.
5. Interfaz en español rioplatense, tono claro y directo. Pensada primero para celular.

## Roles
- `coordinador_general`: ve y edita todo, gestiona usuarios y ajustes.
- `coordinador_circuito`: ve y edita solo los circuitos que tiene asignados (`perfiles.circuitos int[]`).
- `referente`: carga actividades, reclamos y puntos en su circuito; ve solo su circuito; no ve teléfonos.
- `lector`: solo lectura del tablero.

## Orden de trabajo sugerido
1. Scaffold del proyecto, Supabase local (`supabase init`), migración desde `docs/esquema.sql`, seed de
   circuitos y barrios desde `datos/circuitos_barrios.json`.
2. Auth + perfiles + RLS con tests de políticas (un test por rol).
3. Mapa (paridad con el prototipo): tiles, polígonos de circuito, etiquetas de barrio, selección de circuito
   con zoom y velo, puntos por capa, mapa de calor, alta por clic con barrio sugerido.
4. Módulos: Referentes, Agenda (con termómetro), Reclamos. Luego Tablero.
5. PWA offline + cola de sincronización.
6. Módulos de etapa electoral (Escuelas, Fiscales, Día D), ocultos por ajuste `config.etapa_electoral`.
7. Georreferenciación y botón "estoy acá" con GPS.

## Cómo probar el prototipo
Desde la raíz del repo: `python3 -m http.server 8000` y abrir http://localhost:8000/prototipo/ (los tiles
están en `public/tiles`). Fuera de claude.ai guarda en
localStorage (modo local); en el original los datos estaban en la base compartida del artifact.

## Comandos
- `npm run dev` — app en http://127.0.0.1:5173 (requiere `.env.local`, ver `.env.example`).
- `npm run lint`, `npm run typecheck`, `npm run test` (Vitest), `npm run build`.
- `npm run test:db` — tests pgTAP sobre Supabase local (`npx supabase start`, requiere Docker).
- `npm run test:db:local` — mismos tests en un Postgres temporal, sin Docker (PostGIS + pgTAP instalados).
- `npm run seed:generar` — regenera `supabase/seed.sql` desde `datos/circuitos_barrios.json`.

## Convenciones
- Código y nombres de tablas en español sin tildes (`reclamos`, `actividades`), snake_case en la base.
- Componentes chicos, un módulo por carpeta en `src/modulos/`.
- Antes de cada PR: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run test:db` (o `test:db:local`).
- Lógica de negocio (fórmulas, estados, filtros) en `src/dominio/` como funciones puras con tests.
- Acceso a datos en `src/lib/datos/` (`useTablaEnVivo`, `guardarFila`, `borrarFila`, `useContactos`).
- Qué botones mostrar por rol: `src/dominio/permisos.ts` (espejo de RLS; la seguridad la pone la base).
- Piezas de los módulos de lista en `src/componentes/modulo.tsx` (indicadores, filtros, hoja de formulario).

## Permisos
- Quién ve qué: tabla al principio de `supabase/migrations/20261206000003_permisos.sql`.
- Teléfonos solo en `contactos_privados`, que solo lee el coordinador general. Nunca agregar columnas de teléfono
  o contacto en otras tablas (hay un test que lo controla).
- El lector solo accede a números agregados (`resumen_circuitos()`): no darle políticas de lectura de filas.
- Toda política nueva lleva su test en `supabase/tests/database/02_permisos.test.sql`.
