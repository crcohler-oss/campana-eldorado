import { describe, expect, it } from 'vitest'
import { avanzar, diasAbierto, filtroReclamo, indicadoresReclamos, ordenarReclamos, type Reclamo } from './reclamos'

const HOY = '2026-12-31'
const rec = (id: string, fecha: string, estado: Reclamo['estado']): Reclamo => ({
  id, fecha, tema: 'Agua', barrio: null, circuito: 1, descripcion: 'x', planteado_por: null,
  planteado_consentimiento_fecha: null, estado, responsable: null, responsable_nombre: null, respuesta: null,
  fecha_resolucion: null, creado_por: null, creado_en: '',
})
const L = [rec('a', '2026-12-30', 'Relevado'), rec('b', '2026-11-30', 'En gestión'), rec('c', '2026-12-01', 'En gestión'),
  rec('d', '2026-10-01', 'Resuelto'), rec('e', '2026-10-01', 'Sin solución por ahora')]

describe('reclamos', () => {
  it('avance de estado', () => {
    expect(avanzar(L[0], HOY)).toEqual({ texto: 'Pasar a gestión', cambios: { estado: 'En gestión' } })
    expect(avanzar(L[1], HOY)).toEqual({ texto: 'Marcar resuelto', cambios: { estado: 'Resuelto', fecha_resolucion: HOY } })
    expect(avanzar(L[3], HOY)).toBeNull()
  })
  it('días abierto', () => {
    expect(diasAbierto(L[1], HOY)).toBe(31)
    expect(diasAbierto(L[3], HOY)).toBeNull()
  })
  it('filtros e indicadores', () => {
    expect(L.filter(r => filtroReclamo(3, r, HOY)).map(r => r.id)).toEqual(['b'])
    expect(L.filter(r => filtroReclamo(1, r, HOY)).map(r => r.id)).toEqual(['a', 'b', 'c'])
    expect(indicadoresReclamos(L, HOY)).toEqual({ relevados: 1, enGestion: 2, resueltos: 1, sinSolucion: 1, abiertos30: 1 })
  })
  it('orden: más nuevos arriba', () => {
    expect(ordenarReclamos(L).map(r => r.id)).toEqual(['a', 'c', 'b', 'd', 'e'])
  })
})
