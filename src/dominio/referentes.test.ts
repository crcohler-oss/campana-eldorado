import { describe, expect, it } from 'vitest'
import { estadoContacto, filtroReferente, indicadoresReferentes, ordenarReferentes, type Referente } from './referentes'

const HOY = '2026-12-16'
const ref = (nombre: string, ultimo: string | null, extra: Partial<Referente> = {}): Referente => ({
  id: nombre, nombre, barrio: null, circuito: 1, manzanas: null, familias: null, compromiso: null,
  consentimiento_fecha: null, responsable: null, responsable_nombre: null, ultimo_contacto: ultimo, notas: null,
  creado_por: null, creado_en: '', ...extra,
})

describe('estadoContacto', () => {
  it('umbrales de 7 y 15 días', () => {
    expect(estadoContacto(null, HOY)).toMatchObject({ color: 'rojo', texto: 'Nunca contactado' })
    expect(estadoContacto('2026-11-30', HOY)).toMatchObject({ color: 'rojo', dias: 16 })
    expect(estadoContacto('2026-12-01', HOY)).toMatchObject({ color: 'ambar', dias: 15 })
    expect(estadoContacto('2026-12-08', HOY)).toMatchObject({ color: 'ambar', dias: 8 })
    expect(estadoContacto('2026-12-09', HOY)).toMatchObject({ color: 'verde', dias: 7 })
    expect(estadoContacto(HOY, HOY).texto).toBe('Hoy')
  })
})

describe('referentes', () => {
  const rs = [ref('B', '2026-12-10', { familias: 4, compromiso: 'Alto' }), ref('A', null), ref('C', '2026-11-01', { familias: 6 })]
  it('ordena los más olvidados arriba', () => {
    expect(ordenarReferentes(rs).map(r => r.nombre)).toEqual(['A', 'C', 'B'])
  })
  it('filtros', () => {
    expect(rs.filter(r => filtroReferente(1, r, HOY)).map(r => r.nombre)).toEqual(['A', 'C'])
    expect(rs.filter(r => filtroReferente(2, r, HOY)).map(r => r.nombre)).toEqual(['B'])
  })
  it('indicadores', () => {
    expect(indicadoresReferentes(rs, HOY)).toEqual({ total: 3, activos: 1, paraLlamar: 2, familias: 10 })
  })
})
