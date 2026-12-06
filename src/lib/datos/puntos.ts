import type { Punto, TipoPunto } from '../../dominio/puntos'
import { borrarFila, guardarContacto, guardarFila, useContactos, useTablaEnVivo, type Contacto } from './tablas'

const COLUMNAS = 'id, tipo, nombre, barrio, circuito, intensidad, votantes, notas, fx, fy, creado_por, creado_en, actualizado_en'

export interface DatosPunto {
  tipo: TipoPunto
  nombre: string | null
  barrio: string | null
  circuito: number
  intensidad: number
  votantes: number | null
  notas: string | null
  fx: number
  fy: number
}

export type ContactoPunto = Contacto

/** Puntos visibles y sus cambios en vivo; con `conContactos`, también los teléfonos (solo coordinador general). */
export function usePuntos(conContactos: boolean) {
  const { filas, error, cargando, recargar } = useTablaEnVivo<Punto>('puntos', COLUMNAS)
  const { contactos } = useContactos('punto', conContactos)
  return { puntos: filas, contactos, error, cargando, recargar }
}

/** Crea o actualiza un punto. `contacto` undefined: no se toca el teléfono (usuarios que no son el general). */
export async function guardarPunto(datos: DatosPunto, id: string | null, contacto?: Contacto | null): Promise<Punto> {
  const punto = await guardarFila<Punto>('puntos', { ...datos }, id, COLUMNAS)
  if (contacto !== undefined) await guardarContacto('punto', punto.id, contacto)
  return punto
}

export const borrarPunto = (id: string) => borrarFila('puntos', id)
