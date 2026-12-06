import { diasEntre } from './fechas'

export const TEMAS = ['Calles y cunetas', 'Luz / alumbrado', 'Agua', 'Cloacas y desagües', 'Recolección', 'Salud',
  'Seguridad', 'Social / alimentos', 'Transporte', 'Otro'] as const
export const ESTADOS_RECLAMO = ['Relevado', 'En gestión', 'Resuelto', 'Sin solución por ahora'] as const
export type EstadoReclamo = (typeof ESTADOS_RECLAMO)[number]

export interface Reclamo {
  id: string
  fecha: string
  tema: (typeof TEMAS)[number] | null
  barrio: string | null
  circuito: number
  descripcion: string
  planteado_por: string | null
  planteado_consentimiento_fecha: string | null
  estado: EstadoReclamo
  responsable: string | null
  responsable_nombre: string | null
  respuesta: string | null
  fecha_resolucion: string | null
  creado_por: string | null
  creado_en: string
}

export const abierto = (r: Pick<Reclamo, 'estado'>) => r.estado === 'Relevado' || r.estado === 'En gestión'

/** Días abierto (null si ya está cerrado). */
export const diasAbierto = (r: Pick<Reclamo, 'estado' | 'fecha'>, hoy: string) =>
  abierto(r) ? diasEntre(r.fecha, hoy) : null

/** Botón de avance: Relevado → En gestión → Resuelto (con fecha de resolución = hoy). */
export function avanzar(r: Pick<Reclamo, 'estado'>, hoy: string): { texto: string; cambios: Partial<Reclamo> } | null {
  if (r.estado === 'Relevado') return { texto: 'Pasar a gestión', cambios: { estado: 'En gestión' } }
  if (r.estado === 'En gestión') return { texto: 'Marcar resuelto', cambios: { estado: 'Resuelto', fecha_resolucion: hoy } }
  return null
}

export const FILTROS_RECLAMOS = ['Todos', 'Abiertos', 'Resueltos', 'Abiertos hace +30 días'] as const

export function filtroReclamo(i: number, r: Reclamo, hoy: string) {
  switch (i) {
    case 1: return abierto(r)
    case 2: return r.estado === 'Resuelto'
    case 3: return (diasAbierto(r, hoy) ?? 0) > 30
    default: return true
  }
}

export const ordenarReclamos = (rs: Reclamo[]) =>
  [...rs].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado_en.localeCompare(a.creado_en))

export function indicadoresReclamos(rs: Reclamo[], hoy: string) {
  const n = (e: EstadoReclamo) => rs.filter(r => r.estado === e).length
  return {
    relevados: n('Relevado'),
    enGestion: n('En gestión'),
    resueltos: n('Resuelto'),
    sinSolucion: n('Sin solución por ahora'),
    abiertos30: rs.filter(r => filtroReclamo(3, r, hoy)).length,
  }
}
