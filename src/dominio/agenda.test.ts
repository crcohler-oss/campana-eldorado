import { describe, expect, it } from 'vitest'
import { avisoTermometro, estadoVisible, filtroActividad, indicadoresAgenda, ordenarActividades, termometro, type Actividad } from './agenda'

const HOY = '2026-12-02' // miércoles; semana del 30/11 al 06/12
const act = (id: string, fecha: string, estado: Actividad['estado'], extra: Partial<Actividad> = {}): Actividad => ({
  id, fecha, hora: null, tipo: 'Timbreo', estado, barrio: null, circuito: 1, responsable: null, responsable_nombre: null,
  puertas: null, contactos: null, apoyan: null, indecisos: null, no_apoyan: null, pedidos: null, notas: null,
  creado_por: null, creado_en: '', ...extra,
})

const L = [
  act('vieja', '2026-11-20', 'Hecha'),
  act('vencida', '2026-12-01', 'Planificada'),
  act('lunes', '2026-11-30', 'Hecha', { puertas: 30, contactos: 12 }),
  act('jueves', '2026-12-03', 'Planificada', { hora: '18:00' }),
  act('jueves-temprano', '2026-12-03', 'Planificada', { hora: '09:00' }),
  act('suspendida', '2026-12-04', 'Suspendida'),
]

describe('agenda', () => {
  it('vencida', () => {
    expect(estadoVisible(L[1], HOY)).toBe('Vencida')
    expect(estadoVisible(L[3], HOY)).toBe('Planificada')
  })
  it('orden: planificadas próximas primero, después lo más reciente', () => {
    expect(ordenarActividades(L).map(a => a.id))
      .toEqual(['vencida', 'jueves-temprano', 'jueves', 'suspendida', 'lunes', 'vieja'])
  })
  it('filtros', () => {
    const f = (i: number) => L.filter(a => filtroActividad(i, a, HOY)).map(a => a.id)
    expect(f(1)).toEqual(['vencida', 'lunes', 'jueves', 'jueves-temprano', 'suspendida'])
    expect(f(2)).toEqual(['jueves', 'jueves-temprano'])
    expect(f(4)).toEqual(['vencida'])
  })
  it('indicadores de la semana', () => {
    expect(indicadoresAgenda(L, HOY)).toEqual({ hechasSemana: 1, semana: 4, puertasSemana: 30, contactosSemana: 12, vencidas: 1 })
  })
  it('termómetro y aviso', () => {
    expect(termometro([{ apoyan: 3, indecisos: 2, no_apoyan: null }, { apoyan: 1, indecisos: null, no_apoyan: 4 }]))
      .toEqual({ apoyan: 4, indecisos: 2, no: 4, total: 10 })
    expect(avisoTermometro({ contactos: 5, apoyan: 3, indecisos: 2, no_apoyan: 1 })).toMatch(/suman 6/)
    expect(avisoTermometro({ contactos: 6, apoyan: 3, indecisos: 2, no_apoyan: 1 })).toBe('')
  })
})
