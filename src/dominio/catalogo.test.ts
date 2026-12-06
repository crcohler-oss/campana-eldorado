import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { validarCatalogo, type Catalogo } from './catalogo'

const datos = JSON.parse(
  readFileSync(new URL('../../datos/circuitos_barrios.json', import.meta.url), 'utf8'),
) as Catalogo

describe('catálogo de circuitos y barrios', () => {
  it('es válido', () => {
    expect(validarCatalogo(datos)).toEqual([])
  })

  it('tiene 14 circuitos numerados del 1 al 14 y 100 barrios', () => {
    expect(datos.circuitos.map(c => c.numero)).toEqual(Array.from({ length: 14 }, (_, i) => i + 1))
    expect(datos.circuitos.flatMap(c => c.barrios)).toHaveLength(100)
  })

  it('incluye el barrio 42B', () => {
    expect(datos.circuitos.flatMap(c => c.barrios).some(b => b.numero === '42B')).toBe(true)
  })

  it('detecta errores', () => {
    const malo: Catalogo = {
      circuitos: [
        { numero: 1, color: 'rojo', centro: [2, 0], poligonos: [[[0, 0]]], barrios: [
          { numero: '1', nombre: 'A', etiquetas: [] },
          { numero: '1', nombre: '', etiquetas: [[0.5, 1.5]] },
        ] },
      ],
    }
    expect(validarCatalogo(malo)).toHaveLength(6)
  })
})
