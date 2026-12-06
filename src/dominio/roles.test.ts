import { describe, expect, it } from 'vitest'
import { secciones, textoCircuitos, validarInvitacion } from './roles'

describe('validarInvitacion', () => {
  it('normaliza email, nombre y circuitos', () => {
    const r = validarInvitacion({ email: ' Ana@Mail.COM ', nombre: ' Ana ', rol: 'referente', circuitos: [3, 1, 3, 99] })
    expect(r).toEqual({ ok: true, datos: { email: 'ana@mail.com', nombre: 'Ana', rol: 'referente', circuitos: [1, 3] } })
  })

  it('exige circuitos para coordinador de circuito y referente', () => {
    const r = validarInvitacion({ email: 'a@b.co', nombre: 'A', rol: 'coordinador_circuito', circuitos: [] })
    expect(r).toEqual({ ok: false, errores: ['Asigná al menos un circuito.'] })
  })

  it('descarta circuitos para general y lector', () => {
    const r = validarInvitacion({ email: 'a@b.co', nombre: 'A', rol: 'lector', circuitos: [1, 2] })
    expect(r.ok && r.datos.circuitos).toEqual([])
  })

  it('rechaza email y nombre vacíos', () => {
    const r = validarInvitacion({ email: 'no-es-mail', nombre: '  ', rol: 'lector', circuitos: [] })
    expect(r.ok).toBe(false)
    expect(!r.ok && r.errores).toHaveLength(2)
  })
})

describe('secciones', () => {
  it('solo el coordinador general ve teléfonos, usuarios y ajustes', () => {
    expect(secciones('coordinador_general')).toMatchObject({ telefonos: true, usuarios: true, ajustes: true })
    for (const rol of ['coordinador_circuito', 'referente', 'lector'] as const) {
      expect(secciones(rol)).toMatchObject({ telefonos: false, usuarios: false, ajustes: false })
    }
  })

  it('el lector no carga nada', () => {
    expect(secciones('lector').carga).toBe(false)
    expect(secciones('referente').carga).toBe(true)
    expect(secciones('lector').mapa).toBe(false)
  })
})

describe('textoCircuitos', () => {
  it('describe los circuitos asignados', () => {
    expect(textoCircuitos({ rol: 'referente', circuitos: [4] })).toBe('Circuito 4')
    expect(textoCircuitos({ rol: 'coordinador_circuito', circuitos: [1, 2] })).toBe('Circuitos 1, 2')
    expect(textoCircuitos({ rol: 'lector', circuitos: [] })).toBe('Todos los circuitos')
  })
})
