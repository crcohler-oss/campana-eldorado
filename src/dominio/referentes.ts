import { diasEntre } from './fechas'

export type Compromiso = 'Alto' | 'Medio' | 'Bajo'
export const COMPROMISOS: Compromiso[] = ['Medio', 'Alto', 'Bajo']

export interface Referente {
  id: string
  nombre: string
  barrio: string | null
  circuito: number
  manzanas: string | null
  familias: number | null
  compromiso: Compromiso | null
  consentimiento_fecha: string | null
  responsable: string | null
  responsable_nombre: string | null
  ultimo_contacto: string | null
  notas: string | null
  creado_por: string | null
  creado_en: string
}

export type Semaforo = 'rojo' | 'ambar' | 'verde'

/** Nunca o más de 15 días: rojo · 8 a 15: ámbar · hasta 7: verde. */
export function estadoContacto(ultimo: string | null, hoy: string): { texto: string; color: Semaforo; dias: number | null } {
  if (!ultimo) return { texto: 'Nunca contactado', color: 'rojo', dias: null }
  const d = diasEntre(ultimo, hoy)
  if (d > 15) return { texto: `${d} días sin contacto`, color: 'rojo', dias: d }
  if (d > 7) return { texto: `Hace ${d} días`, color: 'ambar', dias: d }
  return { texto: d <= 0 ? 'Hoy' : d === 1 ? 'Ayer' : `Hace ${d} días`, color: 'verde', dias: d }
}

export const activo = (r: Pick<Referente, 'ultimo_contacto'>, hoy: string) =>
  !!r.ultimo_contacto && diasEntre(r.ultimo_contacto, hoy) <= 15

export const FILTROS_REFERENTES = ['Todos', 'Sin contacto +15 días', 'Compromiso alto', 'Compromiso bajo'] as const

export function filtroReferente(i: number, r: Referente, hoy: string) {
  switch (i) {
    case 1: return !activo(r, hoy)
    case 2: return r.compromiso === 'Alto'
    case 3: return r.compromiso === 'Bajo'
    default: return true
  }
}

/** Los más olvidados arriba: primero los nunca contactados, después por días sin contacto. */
export const ordenarReferentes = (rs: Referente[]) =>
  [...rs].sort((a, b) => (a.ultimo_contacto ?? '') .localeCompare(b.ultimo_contacto ?? '') || a.nombre.localeCompare(b.nombre))

export function indicadoresReferentes(rs: Referente[], hoy: string) {
  const activos = rs.filter(r => activo(r, hoy)).length
  return {
    total: rs.length,
    activos,
    paraLlamar: rs.length - activos,
    familias: rs.reduce((s, r) => s + (r.familias ?? 0), 0),
  }
}
