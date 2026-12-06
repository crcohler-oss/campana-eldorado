import { describe, expect, it } from 'vitest'
import { mensajeError } from './errores'

describe('mensajeError', () => {
  it('traduce permisos denegados', () => {
    expect(mensajeError({ code: '42501', message: 'new row violates row-level security policy' }))
      .toBe('No tenés permiso para hacer eso.')
  })
  it('explica el último coordinador general', () => {
    expect(mensajeError({ code: '23514', message: 'Tiene que quedar al menos un coordinador general activo' }))
      .toMatch(/al menos un coordinador general/)
  })
  it('tiene un mensaje por defecto', () => {
    expect(mensajeError(null)).toMatch(/Algo salió mal/)
  })
})
