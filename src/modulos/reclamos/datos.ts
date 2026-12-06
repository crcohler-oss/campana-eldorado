import type { Reclamo } from '../../dominio/reclamos'
import { borrarFila, guardarFila } from '../../lib/datos/tablas'

export const COLUMNAS_RECLAMOS = 'id, fecha, tema, barrio, circuito, descripcion, planteado_por, ' +
  'planteado_consentimiento_fecha, estado, responsable, responsable_nombre, respuesta, fecha_resolucion, creado_por, creado_en'

export type DatosReclamo = Omit<Reclamo, 'id' | 'creado_por' | 'creado_en'>

export const guardarReclamo = (d: Partial<DatosReclamo>, id: string | null) =>
  guardarFila<Reclamo>('reclamos', { ...d }, id, COLUMNAS_RECLAMOS)

export const borrarReclamo = (id: string) => borrarFila('reclamos', id)
