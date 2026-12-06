// Tablero semanal: prioridad por circuito con pesos configurables y el texto "Por qué".
import type { ConteoTipos } from './puntos'

/** Pesos de la fórmula de prioridad (config.pesos_prioridad). */
export interface Pesos {
  floja: number             // por cada zona floja
  votantes: number          // por Σ intensidad de concentración de votantes
  reclamo: number           // por cada reclamo abierto
  ref_sin_contacto: number  // por cada referente sin contacto hace +15 días
  sin_referentes: number    // si el circuito no tiene referentes
  indecisos: number         // × fracción de indecisos del termómetro (0..1)
  rechazo: number           // × fracción de "no nos apoyan" (0..1)
  actividad_hecha: number   // por cada actividad hecha en la semana (negativo: baja la prioridad)
}

export const PESOS_POR_DEFECTO: Pesos = {
  floja: 2, votantes: 1, reclamo: 1, ref_sin_contacto: 1.5, sin_referentes: 3, indecisos: 4, rechazo: 2, actividad_hecha: -2,
}

export const DESCRIPCION_PESOS: Record<keyof Pesos, string> = {
  floja: 'Por cada zona floja del mapa',
  votantes: 'Por cada punto de intensidad de concentración de votantes',
  reclamo: 'Por cada reclamo abierto',
  ref_sin_contacto: 'Por cada referente sin contacto hace más de 15 días',
  sin_referentes: 'Si el circuito no tiene ningún referente',
  indecisos: 'Por la proporción de indecisos en el termómetro (0 a 1)',
  rechazo: 'Por la proporción de "no nos apoyan" en el termómetro (0 a 1)',
  actividad_hecha: 'Por cada actividad hecha esta semana (negativo: baja la prioridad)',
}

/** Acepta lo que venga de la base y completa con los valores por defecto lo que falte o no sea número. */
export function leerPesos(v: unknown): Pesos {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const r = { ...PESOS_POR_DEFECTO }
  for (const k of Object.keys(r) as (keyof Pesos)[]) {
    const n = Number(o[k])
    if (o[k] !== null && o[k] !== '' && Number.isFinite(n)) r[k] = n
  }
  return r
}

/** Lo que la fórmula necesita de un circuito (sale de resumen_circuitos()). */
export interface DatosCircuito {
  circuito: number
  puntos_por_tipo: ConteoTipos
  referentes_total: number
  referentes_activos: number
  referentes_para_llamar: number
  familias: number
  actividades_hechas_semana: number
  actividades_semana: number
  puertas_semana: number
  reclamos_abiertos: number
  apoyan_30: number
  indecisos_30: number
  no_apoyan_30: number
}

export interface FilaTablero {
  circuito: number
  prioridad: number
  motivos: string[]
  zonasFlojas: number
  termometro: { apoyan: number; indecisos: number; no: number; total: number }
  datos: DatosCircuito
  destacado: boolean   // uno de los 3 primeros: "prioridad de la semana"
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

export function prioridad(d: DatosCircuito, p: Pesos): Omit<FilaTablero, 'destacado'> {
  const flojas = d.puntos_por_tipo.floja?.n ?? 0
  const votantes = d.puntos_por_tipo.vot?.intensidad ?? 0
  const total = d.apoyan_30 + d.indecisos_30 + d.no_apoyan_30
  const fIndecisos = total ? d.indecisos_30 / total : 0
  const fRechazo = total ? d.no_apoyan_30 / total : 0

  const valor = p.floja * flojas
    + p.votantes * votantes
    + p.reclamo * d.reclamos_abiertos
    + p.ref_sin_contacto * d.referentes_para_llamar
    + (d.referentes_total ? 0 : p.sin_referentes)
    + p.indecisos * fIndecisos
    + p.rechazo * fRechazo
    + p.actividad_hecha * d.actividades_hechas_semana

  const motivos: string[] = []
  if (!d.referentes_total) motivos.push('sin referentes')
  else if (d.referentes_para_llamar) motivos.push(`${d.referentes_para_llamar} ref. sin contacto`)
  if (d.reclamos_abiertos) motivos.push(plural(d.reclamos_abiertos, 'reclamo abierto', 'reclamos abiertos'))
  if (flojas) motivos.push(plural(flojas, 'zona floja', 'zonas flojas'))
  if (votantes) motivos.push('concentración de votantes')
  if (total && fIndecisos >= 0.3) motivos.push(`${Math.round(fIndecisos * 100)}% indecisos`)
  if (total && fRechazo >= 0.3) motivos.push(`${Math.round(fRechazo * 100)}% no nos apoya`)
  if (d.actividades_hechas_semana) motivos.push(plural(d.actividades_hechas_semana, 'actividad hecha', 'actividades hechas'))

  return {
    circuito: d.circuito,
    prioridad: Math.round(valor * 10) / 10,
    motivos,
    zonasFlojas: flojas,
    termometro: { apoyan: d.apoyan_30, indecisos: d.indecisos_30, no: d.no_apoyan_30, total },
    datos: d,
  }
}

/** Los 14 circuitos ordenados por prioridad (a igual prioridad, por número); los 3 primeros, destacados. */
export function filasTablero(datos: DatosCircuito[], p: Pesos): FilaTablero[] {
  return datos.map(d => prioridad(d, p))
    .sort((a, b) => b.prioridad - a.prioridad || a.circuito - b.circuito)
    .map((f, i) => ({ ...f, destacado: i < 3 }))
}

export interface IndicadoresTablero {
  hechasSemana: number
  semana: number
  puertasSemana: number
  referentesActivos: number
  referentesTotal: number
  referentesParaLlamar: number
  reclamosAbiertos: number
  reclamosAbiertos30: number
  resueltosMes: number
}

export function indicadoresTablero(rs: (DatosCircuito & { reclamos_abiertos_30: number; reclamos_resueltos_mes: number })[]):
  IndicadoresTablero {
  const s = (k: keyof (typeof rs)[number]) => rs.reduce((t, r) => t + (Number(r[k]) || 0), 0)
  return {
    hechasSemana: s('actividades_hechas_semana'),
    semana: s('actividades_semana'),
    puertasSemana: s('puertas_semana'),
    referentesActivos: s('referentes_activos'),
    referentesTotal: s('referentes_total'),
    referentesParaLlamar: s('referentes_para_llamar'),
    reclamosAbiertos: s('reclamos_abiertos'),
    reclamosAbiertos30: s('reclamos_abiertos_30'),
    resueltosMes: s('reclamos_resueltos_mes'),
  }
}
