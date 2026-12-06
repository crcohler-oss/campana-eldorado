import { useEffect, useState } from 'react'
import { mensajeError } from '../errores'
import { supabase } from '../supabase'

export type Tabla = 'puntos' | 'referentes' | 'actividades' | 'reclamos' | 'escuelas' | 'fiscales'

/**
 * Filas de una tabla que el usuario puede ver (RLS) y sus cambios en vivo. Al (re)conectar el canal se vuelve a
 * cargar todo, por si se perdieron cambios mientras no había señal.
 */
export function useTablaEnVivo<T extends { id: string }>(tabla: Tabla, columnas: string, habilitada = true) {
  const [filas, setFilas] = useState<T[]>([])
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const sb = supabase
    if (!sb || !habilitada) return
    let vigente = true

    async function cargar() {
      const r = await sb!.from(tabla).select(columnas)
      if (!vigente) return
      if (r.error) setError(mensajeError(r.error))
      else { setFilas(r.data as unknown as T[]); setError('') }
      setCargando(false)
    }

    const canal = sb.channel(`vivo-${tabla}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: tabla }, cambio => {
        if (cambio.eventType === 'DELETE') {
          const id = (cambio.old as { id?: string }).id
          setFilas(fs => fs.filter(f => f.id !== id))
        } else {
          const nueva = cambio.new as T
          setFilas(fs => [...fs.filter(f => f.id !== nueva.id), nueva])
        }
      })
      .subscribe(estado => { if (estado === 'SUBSCRIBED') void cargar() })
    void cargar()

    return () => { vigente = false; void sb.removeChannel(canal) }
  }, [tabla, columnas, habilitada, version])

  return { filas, error, cargando, recargar: () => setVersion(v => v + 1) }
}

/** Crea o actualiza una fila y devuelve cómo quedó en la base. */
export async function guardarFila<T>(tabla: Tabla, datos: Record<string, unknown>, id: string | null, columnas: string): Promise<T> {
  if (!supabase) throw new Error('sin base')
  const r = id
    ? await supabase.from(tabla).update(datos).eq('id', id).select(columnas).single()
    : await supabase.from(tabla).insert(datos).select(columnas).single()
  if (r.error) throw r.error
  return r.data as T
}

/** Borra una fila. Si RLS no lo permite la base no da error, así que se controla que haya borrado algo. */
export async function borrarFila(tabla: Tabla, id: string): Promise<void> {
  if (!supabase) throw new Error('sin base')
  const r = await supabase.from(tabla).delete().eq('id', id).select('id')
  if (r.error) throw r.error
  if (!r.data?.length) throw { code: '42501' }
}

// ---------- Teléfonos (solo coordinador general) ----------

export type DuenoContacto = 'punto' | 'referente' | 'fiscal'
export interface Contacto { telefono: string; consentimiento_fecha: string }

/** Teléfonos de puntos, referentes o fiscales. Solo se piden si el usuario es coordinador general. */
export function useContactos(dueno: DuenoContacto, habilitado: boolean) {
  const [contactos, setContactos] = useState<Map<string, Contacto>>(new Map())
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const sb = supabase
    if (!sb || !habilitado) return
    let vigente = true
    const cargar = () => sb.from('contactos_privados').select(`${dueno}, telefono, consentimiento_fecha`)
      .not(dueno, 'is', null)
      .then(r => {
        if (vigente && !r.error)
          setContactos(new Map((r.data as unknown as (Record<string, string> & Contacto)[]).map(c => [c[dueno], c])))
      })
    const canal = sb.channel(`vivo-contactos-${dueno}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'contactos_privados' }, () => void cargar())
      .subscribe()
    void cargar()
    return () => { vigente = false; void sb.removeChannel(canal) }
  }, [dueno, habilitado, version])

  return { contactos, recargar: () => setVersion(v => v + 1) }
}

/** Guarda (o borra, con null) el teléfono de un punto, referente o fiscal. */
export async function guardarContacto(dueno: DuenoContacto, id: string, contacto: Contacto | null) {
  if (!supabase) throw new Error('sin base')
  const r = contacto
    ? await supabase.from('contactos_privados').upsert({ [dueno]: id, ...contacto }, { onConflict: dueno })
    : await supabase.from('contactos_privados').delete().eq(dueno, id)
  if (r.error) throw r.error
}
