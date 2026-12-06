import { describe, expect, it } from 'vitest'
import { permisos } from './permisos'

const yo = 'yo'
describe('permisos (espejo de RLS)', () => {
  it('coordinador general', () => {
    const p = permisos({ id: yo, rol: 'coordinador_general', circuitos: [] })
    expect(p.circuitos).toHaveLength(14)
    expect(p.editarReferentes(9) && p.borrar(9, 'otro') && p.telefonos && p.ajustes).toBe(true)
  })
  it('coordinador de circuito', () => {
    const p = permisos({ id: yo, rol: 'coordinador_circuito', circuitos: [1, 2] })
    expect([p.cargar(1), p.cargar(3), p.editarReferentes(2), p.editarReferentes(3)]).toEqual([true, false, true, false])
    expect(p.borrar(1, 'otro')).toBe(true)
    expect(p.telefonos || p.ajustes).toBe(false)
  })
  it('referente', () => {
    const p = permisos({ id: yo, rol: 'referente', circuitos: [1] })
    expect([p.cargar(1), p.editarReferentes(1), p.borrar(1, yo), p.borrar(1, 'otro'), p.borrar(2, yo)])
      .toEqual([true, false, true, false, false])
  })
  it('lector', () => {
    const p = permisos({ id: yo, rol: 'lector', circuitos: [] })
    expect([p.verModulos, p.cargar(1), p.circuitos.length]).toEqual([false, false, 0])
  })
})
