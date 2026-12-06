# Especificación funcional — Sistema de campaña Eldorado

Referencia de comportamiento: `prototipo/index.html`. Lo que sigue describe cada pantalla, sus datos y sus reglas.

## 1. Base geográfica

- **Plano**: `datos/PLANO_ELDORADO_CIRCUITOS.pdf` (vectorial, 14 circuitos, ~100 barrios numerados).
- **Tiles**: `prototipo/tiles/{z}/{x}/{y}.jpg`, 512 px, zooms -2 a 2. A zoom 2 el plano mide 12800 × 6222 px.
  En `L.CRS.Simple` el plano ocupa `[[-1555.5, 0], [0, 3200]]`; un punto (fx, fy) en fracciones va a
  `latlng = [-fy * 1555.5, fx * 3200]`.
- **`datos/circuitos_barrios.json`**: por circuito su color, centro, polígonos aproximados (detectados por color
  del plano, los circuitos 12 y 14 quedaron incompletos) y sus barrios con la posición de la etiqueta numérica.
  Barrios sin etiqueta en el plano: 8, 9, 42, 51, 68 (y 53, 96 que solo están en los recuadros de detalle).
- **Georreferenciación (fase 2)**: elegir ≥ 6 puntos de control bien visibles (cruces de rutas, rotondas) con su
  lat/lng real de OpenStreetMap, calcular una transformación afín (o polinómica de 2º orden) fracción ↔ lat/lng,
  migrar los puntos guardados y pasar a `L.CRS.EPSG3857` con el plano como overlay sobre OSM. Redibujar los
  polígonos de circuito y barrio a mano sobre OSM con una herramienta de edición (Leaflet-Geoman) y guardarlos en
  PostGIS. Recién entonces habilitar "estoy acá" con GPS.

## 2. Mapa

- Capas (cada una con color, se prenden/apagan): Referente barrial, Obra importante, Zona floja, Concentración
  de votantes, Zona fuerte, Reclamo / necesidad vecinal, Escuela de votación, Institución aliada (club, iglesia,
  comedor), Evento / timbreo realizado.
- Cada punto: tipo, nombre, barrio, circuito, intensidad 1–5, votantes aprox. (opcional), contacto, notas,
  cargado por, fecha, coordenadas.
- **Mapa de calor** con los puntos visibles. Peso = intensidad/5; en "Concentración de votantes" con cantidad
  cargada, peso = min(1, 0,3 + votantes/800).
- **Alta por clic**: tocar el plano abre el formulario; se sugiere el barrio cuya etiqueta está más cerca
  (dentro del circuito seleccionado si hay uno) y su circuito. El usuario puede cambiarlo.
- **Selección de circuito** (desde selector, semáforo, tablero o lista de barrios): zoom al circuito, contorno
  marcado, resto de la ciudad oscurecido, etiquetas con nombre de cada barrio, ficha lateral con la lista de
  barrios y conteo de puntos por tipo. Tocar un barrio lo centra y filtra la tabla.
- **Semáforo por circuito**: presión = Σ intensidad de (votantes + zonas flojas + reclamos); cobertura =
  Σ intensidad de (referentes + aliados + eventos + zonas fuertes). Prioridad = presión − cobertura.
  Rojo > 3, ámbar > 0, verde ≤ 0, "—" sin datos.
- Tabla de puntos con buscador y exportación CSV.

## 3. Referentes

Campos: nombre*, barrio, circuito (se completa con el barrio), manzanas o calles que cubre, familias que
contacta, compromiso (Medio/Alto/Bajo), teléfono (solo con consentimiento), responsable del equipo,
último contacto (fecha), notas.
- Estado de contacto: nunca / > 15 días → rojo; 8–15 → ámbar; ≤ 7 → verde. Orden: los más olvidados arriba.
- Botón "Contacté hoy" pone último contacto = hoy.
- Indicadores: total, activos (≤ 15 días), para llamar ya, familias alcanzadas.
- Filtros: sin contacto +15 días, compromiso alto, compromiso bajo.

## 4. Agenda de territorio (con termómetro)

Campos: fecha*, hora, tipo (Timbreo, Reunión con vecinos, Visita a referente, Acto / evento, Recorrida, Otro),
estado (Planificada, Hecha, Suspendida), barrio, circuito, responsable, puertas tocadas, contactos logrados,
**nos apoyan, indecisos, no nos apoyan** (cantidades, nunca personas), qué pidieron los vecinos, notas.
- Planificada con fecha pasada = "Vencida" (rojo).
- Orden: planificadas primero (más próximas arriba), después el resto (más recientes arriba).
- Indicadores: hechas / planificadas esta semana (lunes a domingo), puertas y contactos de la semana, vencidas.
- Filtros: esta semana, próximas, hechas, planificadas vencidas.

## 5. Reclamos y compromisos

Campos: fecha*, tema (Calles y cunetas, Luz / alumbrado, Agua, Cloacas y desagües, Recolección, Salud,
Seguridad, Social / alimentos, Transporte, Otro), barrio, circuito, qué se pide*, quién lo planteó (con
consentimiento), estado (Relevado, En gestión, Resuelto, Sin solución por ahora), responsable,
qué se respondió / hizo, fecha de resolución.
- Botón de avance: Relevado → En gestión → Resuelto (pone fecha de resolución = hoy).
- Días abierto; > 30 días en rojo.
- Indicadores por estado y abiertos +30 días.

## 6. Tablero semanal

- Indicadores: actividades hechas / planificadas en la semana, puertas, referentes activos / total, referentes
  para llamar, reclamos abiertos, resueltos en el mes (y cobertura de fiscales si la etapa electoral está activa).
- Tabla de los 14 circuitos ordenada por prioridad; los 3 primeros marcados como "prioridad de la semana".
- **Prioridad** = 2·zonas flojas + Σ intensidad votantes + reclamos abiertos + 1,5·referentes sin contacto
  + 3 (si no tiene referentes) + 4·%indecisos + 2·%rechazo (termómetro últimos 30 días) − 2·actividades hechas
  en la semana.
- Columna "Por qué" con los motivos en texto ("sin referentes · 32% indecisos · 1 actividad hecha").
- Termómetro: barra apoyo / indecisos / no, con las actividades hechas de los últimos 30 días.
- "Ver en mapa" lleva al circuito.
- Los pesos de la fórmula deberían ser configurables por el coordinador general.

## 7. Etapa electoral (oculta hasta activarla)

Ajuste compartido `config.etapa_electoral`. Al activarlo aparecen:
- **Escuelas**: nombre*, dirección, circuito, mesas, electores, fiscal general, notas. Cobertura = mesas con al
  menos un fiscal de mesa confirmado / mesas.
- **Fiscales**: nombre*, escuela, mesa, rol (Fiscal de mesa, Fiscal general, Suplente), teléfono (con
  consentimiento), capacitado, confirmado, Día D: llegó, Día D: acta. Botones grandes para el Día D.

## 8. Fuera de alcance por decisión del equipo

- Resultados de elecciones anteriores: descartados como base de prioridad (el acompañamiento pasado no
  asegura el próximo). El termómetro de timbreos reemplaza esa función.

## 9. Ideas para después

- Voluntarios (alta, disponibilidad, tareas asignadas).
- Reuniones con instituciones.
- Reporte semanal en PDF para la mesa chica.
- Notificaciones: referentes sin contacto, reclamos vencidos, actividades de mañana.
