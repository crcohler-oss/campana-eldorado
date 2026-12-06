import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Perfil } from '../dominio/roles'
import { ContextoSesion, type EstadoSesion } from './sesion'
import { supabase } from './supabase'

type Usuario = { id: string; email: string }

async function leerPerfil(uid: string): Promise<Perfil | null> {
  if (!supabase) return null
  // RLS: cada usuario solo puede leer su propio perfil (el general, todos).
  const { data } = await supabase
    .from('perfiles').select('id, nombre, email, rol, circuitos, activo').eq('id', uid).maybeSingle()
  return data as Perfil | null
}

export function ProveedorSesion({ children }: { children: ReactNode }) {
  // undefined: todavía no se sabe si hay sesión; null: no hay.
  const [usuario, setUsuario] = useState<Usuario | null | undefined>(undefined)
  const [cargado, setCargado] = useState<{ uid: string; perfil: Perfil | null } | null>(null)

  // Sesión de Supabase: se restaura del almacenamiento y se actualiza al entrar por el link del mail.
  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((_evento, sesion) => {
      const u = sesion?.user
      setUsuario(prev => (u ? (prev?.id === u.id ? prev : { id: u.id, email: u.email ?? '' }) : null))
    })
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!usuario) return
    let vigente = true
    leerPerfil(usuario.id).then(perfil => { if (vigente) setCargado({ uid: usuario.id, perfil }) })
    return () => { vigente = false }
  }, [usuario])

  const recargarPerfil = useCallback(async () => {
    if (!usuario) return
    setCargado({ uid: usuario.id, perfil: await leerPerfil(usuario.id) })
  }, [usuario])

  const actual: EstadoSesion = useMemo(() => {
    if (!supabase) return { estado: 'sin_configurar' }
    if (usuario === undefined) return { estado: 'cargando' }
    if (usuario === null) return { estado: 'sin_sesion' }
    if (cargado?.uid !== usuario.id) return { estado: 'cargando' }
    return cargado.perfil?.activo
      ? { estado: 'listo', email: usuario.email, perfil: cargado.perfil }
      : { estado: 'sin_perfil', email: usuario.email }
  }, [usuario, cargado])

  const valor = useMemo(() => ({
    actual,
    recargarPerfil,
    salir: async () => { await supabase?.auth.signOut() },
  }), [actual, recargarPerfil])

  return <ContextoSesion.Provider value={valor}>{children}</ContextoSesion.Provider>
}
