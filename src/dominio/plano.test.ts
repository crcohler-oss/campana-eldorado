import { describe, expect, it } from 'vitest'
import {
  ALTO, ANCHO, BARRIOS, aFraccion, aLatLng, etiquetasEnPlano, limitesCircuito, sugerirBarrio, textoBarrio,
  type Barrio,
} from './plano'

describe('coordenadas', () => {
  it('fracción ↔ latlng ida y vuelta', () => {
    expect(aLatLng(0.5, 0.25)).toEqual([-0.25 * ALTO, 0.5 * ANCHO])
    const [lat, lng] = aLatLng(0.123, 0.456)
    const f = aFraccion(lat, lng)
    expect(f.fx).toBeCloseTo(0.123)
    expect(f.fy).toBeCloseTo(0.456)
  })
})

describe('catálogo del plano', () => {
  it('tiene los 100 barrios con su circuito', () => {
    expect(BARRIOS).toHaveLength(100)
    expect(BARRIOS.find(b => b.numero === '42B')?.circuito).toBe(6)
  })
  it('textoBarrio', () => {
    expect(textoBarrio('1')).toBe('1 Lomas del Paraná')
    expect(textoBarrio(null)).toBe('')
  })
  it('descarta etiquetas de los recuadros', () => {
    expect(etiquetasEnPlano({ etiquetas: [[0.5, 0.5], [0.9, 0.5]] })).toEqual([[0.5, 0.5]])
  })
})

describe('sugerirBarrio', () => {
  const b = (numero: string, circuito: number, x: number, y: number): Barrio =>
    ({ numero, nombre: numero, circuito, etiquetas: [[x, y]] })
  const cand = [b('1', 1, 0.2, 0.2), b('2', 2, 0.5, 0.5), b('3', 3, 0.95, 0.5)]

  it('sugiere el barrio más cercano y su circuito', () => {
    expect(sugerirBarrio(0.21, 0.21, cand)).toEqual({ circuito: 1, barrio: '1' })
  })
  it('lejos de toda etiqueta, sugiere solo el circuito', () => {
    expect(sugerirBarrio(0.35, 0.8, cand)).toEqual({ circuito: 2, barrio: null })
  })
  it('ignora etiquetas de recuadros', () => {
    expect(sugerirBarrio(0.94, 0.5, cand)?.circuito).toBe(2)
  })
  it('sin candidatos, null', () => {
    expect(sugerirBarrio(0.5, 0.5, [])).toBeNull()
  })
  it('funciona con el catálogo real', () => {
    const uno = BARRIOS.find(x => x.numero === '1')!
    const [x, y] = uno.etiquetas[0]
    expect(sugerirBarrio(x + 0.001, y, BARRIOS)).toEqual({ circuito: 1, barrio: '1' })
  })
})

describe('limitesCircuito', () => {
  it('contiene el contorno con margen', () => {
    const [[x0, y0], [x1, y1]] = limitesCircuito(1)!
    expect(x0).toBeLessThan(x1)
    expect(y0).toBeLessThan(y1)
    expect(limitesCircuito(99)).toBeNull()
  })
})
