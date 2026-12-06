import type { Referente } from '../../dominio/referentes'
import { borrarFila, guardarContacto, guardarFila, type Contacto } from '../../lib/datos/tablas'

export const COLUMNAS_REFERENTES = 'id, nombre, barrio, circuito, manzanas, familias, compromiso, consentimiento_fecha, ' +
  'responsable, responsable_nombre, ultimo_contacto, notas, creado_por, creado_en'

export type DatosReferente = Omit<Referente, 'id' | 'creado_por' | 'creado_en'>

export async function guardarReferente(d: DatosReferente, id: string | null, contacto?: Contacto | null) {
  const r = await guardarFila<Referente>('referentes', { ...d }, id, COLUMNAS_REFERENTES)
  if (contacto !== undefined) await guardarContacto('referente', r.id, contacto)
  return r
}

export const contactarHoy = (id: string, hoy: string) =>
  guardarFila<Referente>('referentes', { ultimo_contacto: hoy }, id, COLUMNAS_REFERENTES)

export const borrarReferente = (id: string) => borrarFila('referentes', id)
