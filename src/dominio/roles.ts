// Roles y reglas de usuarios. La base aplica los permisos (RLS); esto solo arma la interfaz y valida
// formularios antes de mandarlos.

export const ROLES = ['coordinador_general', 'coordinador_circuito', 'referente', 'lector'] as const
export type Rol = (typeof ROLES)[number]

export const NOMBRE_ROL: Record<Rol, string> = {
  coordinador_general: 'Coordinador general',
  coordinador_circuito: 'Coordinador de circuito',
  referente: 'Referente',
  lector: 'Lector',
}

export const DESCRIPCION_ROL: Record<Rol, string> = {
  coordinador_general: 'Ve y edita todo, gestiona usuarios y ajustes. Es el único que ve teléfonos.',
  coordinador_circuito: 'Ve y edita sus circuitos. No ve teléfonos.',
  referente: 'Carga actividades, reclamos y puntos en su circuito. No ve teléfonos.',
  lector: 'Solo ve los números del tablero, sin datos de personas.',
}

export const CIRCUITOS = Array.from({ length: 14 }, (_, i) => i + 1)

/** Los roles que trabajan por circuito necesitan al menos uno asignado. */
export const necesitaCircuitos = (rol: Rol) => rol === 'coordinador_circuito' || rol === 'referente'

export interface Perfil {
  id: string
  nombre: string
  email: string | null
  rol: Rol
  circuitos: number[]
  activo: boolean
}

export interface Invitacion {
  email: string
  nombre: string
  rol: Rol
  circuitos: number[]
  usada_en: string | null
}

export interface DatosInvitacion {
  email: string
  nombre: string
  rol: Rol
  circuitos: number[]
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Normaliza y valida una invitación. Devuelve los datos listos para guardar o la lista de errores. */
export function validarInvitacion(d: DatosInvitacion):
  { ok: true; datos: DatosInvitacion } | { ok: false; errores: string[] } {
  const email = d.email.trim().toLowerCase()
  const nombre = d.nombre.trim()
  const circuitos = necesitaCircuitos(d.rol)
    ? [...new Set(d.circuitos)].filter(c => CIRCUITOS.includes(c)).sort((a, b) => a - b)
    : []
  const errores: string[] = []
  if (!EMAIL.test(email)) errores.push('El email no es válido.')
  if (!nombre) errores.push('Falta el nombre.')
  if (!ROLES.includes(d.rol)) errores.push('Elegí un rol.')
  if (necesitaCircuitos(d.rol) && circuitos.length === 0) errores.push('Asigná al menos un circuito.')
  return errores.length ? { ok: false, errores } : { ok: true, datos: { email, nombre, rol: d.rol, circuitos } }
}

/** Secciones de la app que se muestran según el rol (la base igual filtra los datos). */
export function secciones(rol: Rol) {
  return {
    usuarios: rol === 'coordinador_general',
    ajustes: rol === 'coordinador_general',
    telefonos: rol === 'coordinador_general',
    carga: rol !== 'lector',
    mapa: rol !== 'lector',   // el mapa muestra filas (puntos): el lector solo ve números
    electoral: rol === 'coordinador_general' || rol === 'coordinador_circuito',
  }
}

export const textoCircuitos = (p: Pick<Perfil, 'rol' | 'circuitos'>) =>
  necesitaCircuitos(p.rol)
    ? p.circuitos.length === 1 ? `Circuito ${p.circuitos[0]}` : `Circuitos ${p.circuitos.join(', ')}`
    : 'Todos los circuitos'
