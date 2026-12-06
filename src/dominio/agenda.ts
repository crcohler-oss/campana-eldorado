import { enSemana } from './fechas'

export const TIPOS_ACTIVIDAD = ['Timbreo', 'Reunión con vecinos', 'Visita a referente', 'Acto / evento', 'Recorrida', 'Otro'] as const
export const ESTADOS_ACTIVIDAD = ['Planificada', 'Hecha', 'Suspendida'] as const
export type EstadoActividad = (typeof ESTADOS_ACTIVIDAD)[number]

export interface Actividad {
  id: string
  fecha: string
  hora: string | null
  tipo: (typeof TIPOS_ACTIVIDAD)[number] | null
  estado: EstadoActividad
  barrio: string | null
  circuito: number
  responsable: string | null
  responsable_nombre: string | null
  puertas: number | null
  contactos: number | null
  apoyan: number | null       // termómetro: solo cantidades
  indecisos: number | null
  no_apoyan: number | null
  pedidos: string | null
  notas: string | null
  creado_por: string | null
  creado_en: string
}

export const vencida = (a: Pick<Actividad, 'estado' | 'fecha'>, hoy: string) => a.estado === 'Planificada' && a.fecha < hoy

/** Estado para mostrar: una planificada con fecha pasada se muestra como "Vencida". */
export const estadoVisible = (a: Pick<Actividad, 'estado' | 'fecha'>, hoy: string) =>
  vencida(a, hoy) ? 'Vencida' : a.estado

export const FILTROS_AGENDA = ['Todas', 'Esta semana', 'Próximas', 'Hechas', 'Planificadas vencidas'] as const

export function filtroActividad(i: number, a: Actividad, hoy: string) {
  switch (i) {
    case 1: return enSemana(a.fecha, hoy)
    case 2: return a.estado === 'Planificada' && a.fecha >= hoy
    case 3: return a.estado === 'Hecha'
    case 4: return vencida(a, hoy)
    default: return true
  }
}

/** Planificadas primero (las más próximas arriba); después el resto (las más recientes arriba). */
export function ordenarActividades(as: Actividad[]) {
  const clave = (a: Actividad) => a.fecha + (a.hora ?? '')
  return [...as].sort((a, b) => {
    const pa = a.estado === 'Planificada', pb = b.estado === 'Planificada'
    if (pa !== pb) return pa ? -1 : 1
    return pa ? clave(a).localeCompare(clave(b)) : clave(b).localeCompare(clave(a))
  })
}

export function indicadoresAgenda(as: Actividad[], hoy: string) {
  const semana = as.filter(a => enSemana(a.fecha, hoy) && a.estado !== 'Suspendida')
  const hechas = semana.filter(a => a.estado === 'Hecha')
  return {
    hechasSemana: hechas.length,
    semana: semana.length,
    puertasSemana: hechas.reduce((s, a) => s + (a.puertas ?? 0), 0),
    contactosSemana: hechas.reduce((s, a) => s + (a.contactos ?? 0), 0),
    vencidas: as.filter(a => vencida(a, hoy)).length,
  }
}

export interface Termometro { apoyan: number; indecisos: number; no: number; total: number }

export function termometro(as: Pick<Actividad, 'apoyan' | 'indecisos' | 'no_apoyan'>[]): Termometro {
  const apoyan = as.reduce((s, a) => s + (a.apoyan ?? 0), 0)
  const indecisos = as.reduce((s, a) => s + (a.indecisos ?? 0), 0)
  const no = as.reduce((s, a) => s + (a.no_apoyan ?? 0), 0)
  return { apoyan, indecisos, no, total: apoyan + indecisos + no }
}

/** Aviso (no bloquea) si las respuestas del termómetro suman más que los contactos logrados. */
export function avisoTermometro(a: Pick<Actividad, 'contactos' | 'apoyan' | 'indecisos' | 'no_apoyan'>): string {
  const t = termometro([a]).total
  if (a.contactos != null && t > a.contactos)
    return `Apoyan + indecisos + no suman ${t}, más que los ${a.contactos} contactos logrados. Revisalo.`
  return ''
}
