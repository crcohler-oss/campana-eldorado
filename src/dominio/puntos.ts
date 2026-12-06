// Puntos del mapa: tipos, peso en el mapa de calor, semáforo por circuito, búsqueda y CSV.

export type TipoPunto = 'ref' | 'obra' | 'floja' | 'vot' | 'fuerte' | 'reclamo' | 'escuela' | 'aliado' | 'evento'

/** efecto: 'presion' suma al semáforo en rojo, 'cobertura' en verde, 'neutro' no cuenta. */
export interface DefTipo { k: TipoPunto; nombre: string; color: string; efecto: 'presion' | 'cobertura' | 'neutro' }

export const TIPOS: DefTipo[] = [
  { k: 'ref', nombre: 'Referente barrial', color: '#2563eb', efecto: 'cobertura' },
  { k: 'obra', nombre: 'Obra importante', color: '#f59e0b', efecto: 'neutro' },
  { k: 'floja', nombre: 'Zona floja', color: '#e4002b', efecto: 'presion' },
  { k: 'vot', nombre: 'Concentración de votantes', color: '#7c3aed', efecto: 'presion' },
  { k: 'fuerte', nombre: 'Zona fuerte', color: '#16a34a', efecto: 'cobertura' },
  { k: 'reclamo', nombre: 'Reclamo / necesidad vecinal', color: '#db2777', efecto: 'presion' },
  { k: 'escuela', nombre: 'Escuela de votación', color: '#0f172a', efecto: 'neutro' },
  { k: 'aliado', nombre: 'Institución aliada (club, iglesia, comedor)', color: '#0d9488', efecto: 'cobertura' },
  { k: 'evento', nombre: 'Evento / timbreo realizado', color: '#a16207', efecto: 'cobertura' },
]
export const TIPO = Object.fromEntries(TIPOS.map(t => [t.k, t])) as Record<TipoPunto, DefTipo>

export interface Punto {
  id: string
  tipo: TipoPunto
  nombre: string | null
  barrio: string | null
  circuito: number
  intensidad: number
  votantes: number | null
  notas: string | null
  fx: number
  fy: number
  creado_por: string | null
  creado_en: string
  actualizado_en: string | null
}

/** Peso en el mapa de calor (0..1): intensidad/5; votantes con cantidad: min(1, 0,3 + votantes/800). */
export function pesoCalor(p: Pick<Punto, 'tipo' | 'intensidad' | 'votantes'>): number {
  if (p.tipo === 'vot' && p.votantes) return Math.min(1, 0.3 + p.votantes / 800)
  return p.intensidad / 5
}

/** Por circuito y tipo: cantidad de puntos y suma de intensidades (mismo formato que resumen_circuitos()). */
export type ConteoTipos = Partial<Record<TipoPunto, { n: number; intensidad: number }>>

export function contarPorTipo(puntos: Pick<Punto, 'tipo' | 'intensidad'>[]): ConteoTipos {
  const r: ConteoTipos = {}
  for (const p of puntos) {
    const c = (r[p.tipo] ??= { n: 0, intensidad: 0 })
    c.n++; c.intensidad += p.intensidad
  }
  return r
}

export type ColorSemaforo = 'rojo' | 'ambar' | 'verde' | 'sin_datos'

export interface FilaSemaforo {
  circuito: number
  presion: number     // Σ intensidad de votantes + zonas flojas + reclamos
  cobertura: number   // Σ intensidad de referentes + aliados + eventos + zonas fuertes
  prioridad: number   // presión − cobertura
  puntos: number
  color: ColorSemaforo
}

/** Semáforo de un circuito: rojo > 3, ámbar > 0, verde ≤ 0, sin datos si no tiene puntos. */
export function semaforo(circuito: number, conteo: ConteoTipos): FilaSemaforo {
  let presion = 0, cobertura = 0, puntos = 0
  for (const t of TIPOS) {
    const c = conteo[t.k]
    if (!c) continue
    puntos += c.n
    if (t.efecto === 'presion') presion += c.intensidad
    if (t.efecto === 'cobertura') cobertura += c.intensidad
  }
  const prioridad = presion - cobertura
  const color: ColorSemaforo = !puntos ? 'sin_datos' : prioridad > 3 ? 'rojo' : prioridad > 0 ? 'ambar' : 'verde'
  return { circuito, presion, cobertura, prioridad, puntos, color }
}

/** Busca en tipo, nombre, barrio, notas, quién lo cargó y (si viene) teléfono. Sin distinguir tildes. */
export function coincide(textoBuscado: string, campos: (string | null | undefined)[]): boolean {
  const q = normalizar(textoBuscado)
  if (!q) return true
  const todo = normalizar(campos.filter(Boolean).join(' '))
  return q.split(/\s+/).every(palabra => todo.includes(palabra))
}

export const normalizar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

export const ordenarPuntos = <T extends Pick<Punto, 'circuito' | 'tipo' | 'creado_en'>>(ps: T[]) =>
  [...ps].sort((a, b) => a.circuito - b.circuito
    || TIPOS.findIndex(t => t.k === a.tipo) - TIPOS.findIndex(t => t.k === b.tipo)
    || b.creado_en.localeCompare(a.creado_en))

/** CSV con separador coma y comillas, con BOM para que Excel respete las tildes. */
export function aCsv(encabezados: string[], filas: (string | number | null | undefined)[][]): string {
  const celda = (v: string | number | null | undefined) => {
    const s = String(v ?? '')
    // Evita que una celda que empieza con = + - @ se interprete como fórmula al abrirla en una planilla.
    const seguro = /^[=+\-@\t\r]/.test(s) ? "'" + s : s
    return '"' + seguro.replace(/"/g, '""') + '"'
  }
  return '﻿' + [encabezados, ...filas].map(f => f.map(celda).join(',')).join('\r\n')
}
