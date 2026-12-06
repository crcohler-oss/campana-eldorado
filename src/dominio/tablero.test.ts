import { describe, expect, it } from 'vitest'
import { PESOS_POR_DEFECTO, filasTablero, leerPesos, prioridad, type DatosCircuito } from './tablero'

const base = (circuito: number, extra: Partial<DatosCircuito> = {}): DatosCircuito => ({
  circuito, puntos_por_tipo: {}, referentes_total: 1, referentes_activos: 1, referentes_para_llamar: 0, familias: 0,
  actividades_hechas_semana: 0, actividades_semana: 0, puertas_semana: 0, reclamos_abiertos: 0,
  apoyan_30: 0, indecisos_30: 0, no_apoyan_30: 0, ...extra,
})

describe('prioridad', () => {
  it('aplica la fórmula de la especificación', () => {
    const d = base(1, {
      puntos_por_tipo: { floja: { n: 2, intensidad: 7 }, vot: { n: 1, intensidad: 3 } },
      referentes_total: 3, referentes_para_llamar: 2, reclamos_abiertos: 1,
      apoyan_30: 5, indecisos_30: 3, no_apoyan_30: 2, actividades_hechas_semana: 1,
    })
    // 2·2 + 3 + 1 + 1,5·2 + 0 + 4·0,3 + 2·0,2 − 2·1 = 10,6
    expect(prioridad(d, PESOS_POR_DEFECTO).prioridad).toBeCloseTo(10.6)
  })

  it('suma por no tener referentes y arma el "por qué"', () => {
    const f = prioridad(base(2, {
      referentes_total: 0, referentes_activos: 0, apoyan_30: 10, indecisos_30: 8, no_apoyan_30: 7, actividades_hechas_semana: 1,
    }), PESOS_POR_DEFECTO)
    expect(f.prioridad).toBeCloseTo(3 + 4 * 0.32 + 2 * 0.28 - 2, 1)
    expect(f.motivos).toEqual(['sin referentes', '32% indecisos', '1 actividad hecha'])
  })

  it('sin termómetro no suma por indecisos ni rechazo', () => {
    expect(prioridad(base(3), PESOS_POR_DEFECTO).prioridad).toBe(0)
  })

  it('usa los pesos configurados', () => {
    const d = base(4, { reclamos_abiertos: 2 })
    expect(prioridad(d, { ...PESOS_POR_DEFECTO, reclamo: 5 }).prioridad).toBe(10)
  })
})

describe('filasTablero', () => {
  it('ordena por prioridad y destaca los 3 primeros', () => {
    const f = filasTablero([base(1), base(2, { reclamos_abiertos: 3 }), base(3, { reclamos_abiertos: 1 }),
      base(4, { reclamos_abiertos: 1 }), base(5, { reclamos_abiertos: 2 })], PESOS_POR_DEFECTO)
    expect(f.map(x => x.circuito)).toEqual([2, 5, 3, 4, 1])
    expect(f.map(x => x.destacado)).toEqual([true, true, true, false, false])
  })
})

describe('leerPesos', () => {
  it('completa lo que falta y descarta lo inválido', () => {
    expect(leerPesos({ floja: 5, reclamo: 'x', rechazo: '3' })).toEqual({ ...PESOS_POR_DEFECTO, floja: 5, rechazo: 3 })
    expect(leerPesos(null)).toEqual(PESOS_POR_DEFECTO)
  })
})
