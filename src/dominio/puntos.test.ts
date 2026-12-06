import { describe, expect, it } from 'vitest'
import { aCsv, coincide, contarPorTipo, ordenarPuntos, pesoCalor, semaforo } from './puntos'

describe('pesoCalor', () => {
  it('intensidad / 5', () => {
    expect(pesoCalor({ tipo: 'floja', intensidad: 4, votantes: null })).toBeCloseTo(0.8)
  })
  it('votantes con cantidad', () => {
    expect(pesoCalor({ tipo: 'vot', intensidad: 1, votantes: 400 })).toBeCloseTo(0.8)
    expect(pesoCalor({ tipo: 'vot', intensidad: 1, votantes: 5000 })).toBe(1)
  })
  it('votantes sin cantidad usa intensidad', () => {
    expect(pesoCalor({ tipo: 'vot', intensidad: 5, votantes: null })).toBe(1)
  })
})

describe('semaforo', () => {
  it('presión − cobertura', () => {
    const c = contarPorTipo([
      { tipo: 'floja', intensidad: 4 }, { tipo: 'vot', intensidad: 3 }, { tipo: 'reclamo', intensidad: 2 },
      { tipo: 'ref', intensidad: 3 }, { tipo: 'obra', intensidad: 5 },
    ])
    expect(semaforo(1, c)).toEqual({ circuito: 1, presion: 9, cobertura: 3, prioridad: 6, puntos: 5, color: 'rojo' })
  })
  it('umbrales', () => {
    expect(semaforo(1, { floja: { n: 1, intensidad: 3 } }).color).toBe('ambar')
    expect(semaforo(1, { floja: { n: 1, intensidad: 4 } }).color).toBe('rojo')
    expect(semaforo(1, { ref: { n: 1, intensidad: 1 } }).color).toBe('verde')
    expect(semaforo(1, { obra: { n: 1, intensidad: 5 } }).color).toBe('verde')
    expect(semaforo(1, {}).color).toBe('sin_datos')
  })
})

describe('coincide', () => {
  it('ignora tildes y mayúsculas, todas las palabras', () => {
    expect(coincide('fatima zona', ['Zona floja', 'Ntra. Sra. de Fátima'])).toBe(true)
    expect(coincide('fatima fuerte', ['Zona floja', 'Ntra. Sra. de Fátima'])).toBe(false)
    expect(coincide('  ', [null])).toBe(true)
  })
})

describe('ordenarPuntos', () => {
  it('por circuito, tipo y más nuevos primero', () => {
    const r = ordenarPuntos([
      { circuito: 2, tipo: 'ref' as const, creado_en: '2026-01-01' },
      { circuito: 1, tipo: 'floja' as const, creado_en: '2026-01-01' },
      { circuito: 1, tipo: 'ref' as const, creado_en: '2026-01-01' },
      { circuito: 1, tipo: 'ref' as const, creado_en: '2026-02-01' },
    ])
    expect(r.map(p => `${p.circuito}${p.tipo}${p.creado_en.slice(5, 7)}`)).toEqual(['1ref02', '1ref01', '1floja01', '2ref01'])
  })
})

describe('aCsv', () => {
  it('escapa comillas y neutraliza fórmulas', () => {
    const csv = aCsv(['a', 'b'], [['dijo "hola"', '=1+1'], [null, 3]])
    expect(csv).toBe('﻿"a","b"\r\n"dijo ""hola""","\'=1+1"\r\n"","3"')
  })
})
