import { describe, expect, it } from 'vitest'
import { diasEntre, enSemana, fechaCorta, hoyLocal, lunesDe, sumarDias } from './fechas'

describe('fechas', () => {
  it('hoyLocal', () => expect(hoyLocal(new Date(2026, 0, 5))).toBe('2026-01-05'))
  it('diasEntre', () => {
    expect(diasEntre('2026-12-01', '2026-12-16')).toBe(15)
    expect(diasEntre('2026-03-01', '2026-03-31')).toBe(30) // cruza cambio de horario en otros países
  })
  it('sumarDias cruza meses y años', () => expect(sumarDias('2026-12-30', 3)).toBe('2027-01-02'))
  it('lunesDe', () => {
    expect(lunesDe('2026-12-06')).toBe('2026-11-30') // domingo
    expect(lunesDe('2026-11-30')).toBe('2026-11-30') // lunes
  })
  it('enSemana', () => {
    expect(enSemana('2026-11-30', '2026-12-06')).toBe(true)
    expect(enSemana('2026-12-07', '2026-12-06')).toBe(false)
    expect(enSemana(null, '2026-12-06')).toBe(false)
  })
  it('fechaCorta', () => expect(fechaCorta('2026-12-06')).toBe('06/12/2026'))
})
