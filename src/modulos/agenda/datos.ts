import type { Actividad } from '../../dominio/agenda'
import { borrarFila, guardarFila } from '../../lib/datos/tablas'

export const COLUMNAS_ACTIVIDADES = 'id, fecha, hora, tipo, estado, barrio, circuito, responsable, responsable_nombre, ' +
  'puertas, contactos, apoyan, indecisos, no_apoyan, pedidos, notas, creado_por, creado_en'

export type DatosActividad = Omit<Actividad, 'id' | 'creado_por' | 'creado_en'>

export const guardarActividad = (d: DatosActividad, id: string | null) =>
  guardarFila<Actividad>('actividades', { ...d }, id, COLUMNAS_ACTIVIDADES)

export const borrarActividad = (id: string) => borrarFila('actividades', id)
