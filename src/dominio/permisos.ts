// Qué botones mostrar según el rol. Replica las políticas de la base (supabase/migrations/*_permisos.sql)
// solo para no ofrecer acciones que la base va a rechazar: la seguridad real la pone la base.
import { CIRCUITOS, type Perfil } from './roles'

export interface Permisos {
  circuitos: number[]                                   // en los que puede trabajar
  verModulos: boolean                                   // referentes, agenda, reclamos, mapa
  cargar: (circuito: number) => boolean                 // puntos, actividades, reclamos
  editarReferentes: (circuito: number) => boolean
  borrar: (circuito: number, creadoPor: string | null) => boolean
  telefonos: boolean
  ajustes: boolean
}

export function permisos(p: Pick<Perfil, 'id' | 'rol' | 'circuitos'>): Permisos {
  const general = p.rol === 'coordinador_general'
  const circuitos = general ? CIRCUITOS : p.rol === 'lector' ? [] : p.circuitos
  const coordina = (c: number) => general || (p.rol === 'coordinador_circuito' && p.circuitos.includes(c))
  const trabaja = (c: number) => circuitos.includes(c)
  return {
    circuitos,
    verModulos: p.rol !== 'lector',
    cargar: trabaja,
    editarReferentes: coordina,
    borrar: (c, creadoPor) => coordina(c) || (trabaja(c) && creadoPor === p.id),
    telefonos: general,
    ajustes: general,
  }
}
