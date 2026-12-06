# Sistema de campaña Eldorado — paquete para Claude Code

## Qué hay acá
- `CLAUDE.md` — instrucciones que Claude Code lee solo al abrir la carpeta: stack, reglas, roles y orden de trabajo.
- `prototipo/` — el sistema que ya usa el equipo (HTML + Leaflet). Los tiles del plano están en `public/tiles/`.
- `src/`, `supabase/`, `scripts/` — la app nueva (ver comandos en `CLAUDE.md`).
- `docs/DECISIONES.md` — decisiones tomadas durante la construcción.
- `datos/circuitos_barrios.json` — los 14 circuitos y 100 barrios con colores, contornos y ubicación de etiquetas.
- `datos/PLANO_ELDORADO_CIRCUITOS.pdf` — el plano original.
- `docs/ESPECIFICACION.md` — qué hace cada pantalla, campos, reglas y fórmula de prioridad.
- `docs/esquema.sql` — base de datos inicial para Supabase con roles y permisos.

## Cómo arrancar
1. Descomprimí la carpeta, entrá con la terminal y ejecutá `claude`.
2. Pegale este primer mensaje:

> Leé CLAUDE.md y docs/ESPECIFICACION.md, y mirá el prototipo en prototipo/index.html.
> Proponeme un plan por etapas para construir la app siguiendo el "Orden de trabajo sugerido".
> No escribas código todavía: primero mostrame el plan, la estructura de carpetas y las dudas que tengas.

3. Aprobá el plan y avanzá etapa por etapa (una etapa = un commit revisado).

## Antes de pasar a producción
- Crear la cuenta de Supabase y el hosting a nombre de la campaña, no de la Municipalidad ni de personas del Municipio.
- Migrar los datos ya cargados: en cada pestaña del prototipo, "Copiar CSV" y pedirle a Claude Code un script de importación.
- Revisar con alguien de confianza las políticas de permisos (quién ve teléfonos y qué ve cada coordinador).
