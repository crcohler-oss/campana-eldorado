import { createContext, useContext } from 'react'
import type { Perfil } from '../dominio/roles'

export type EstadoSesion =
  | { estado: 'sin_configurar' }
  | { estado: 'cargando' }
  | { estado: 'sin_sesion' }
  | { estado: 'sin_perfil'; email: string }   // entró pero no fue invitado o está dado de baja
  | { estado: 'listo'; email: string; perfil: Perfil }

export interface Sesion {
  actual: EstadoSesion
  salir: () => Promise<void>
  recargarPerfil: () => Promise<void>
}

export const ContextoSesion = createContext<Sesion | null>(null)

export function useSesion(): Sesion {
  const s = useContext(ContextoSesion)
  if (!s) throw new Error('useSesion fuera de <ProveedorSesion>')
  return s
}

/** Para pantallas que solo se muestran con sesión y perfil activos. */
export function usePerfil(): Perfil {
  const { actual } = useSesion()
  if (actual.estado !== 'listo') throw new Error('usePerfil sin perfil cargado')
  return actual.perfil
}
