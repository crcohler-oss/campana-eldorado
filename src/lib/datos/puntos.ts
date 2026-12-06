import { useEffect, useState } from 'react'
import type { Punto, TipoPunto } from '../../dominio/puntos'
import { mensajeError } from '../errores'
import { supabase } from '../supabase'

const COLUMNAS = 'id, tipo, nombre, barrio, circuito, intensidad, votantes, notas, fx, fy, creado_por, creado_en, actualizado_en'

export interface DatosPunto {
  tipo: TipoPunto
  nombre: string | null
  barrio: string | null
  circuito: number
  intensidad: number
  votantes: number | null
  notas: string | null
  fx: number
  fy: number
}

/** Teléfono de un punto con la fecha del consentimiento (solo coordinador general). */
export interface ContactoPunto { telefono: string; consentimiento_fecha: string }

/**
 * Puntos que el usuario puede ver (RLS) y sus cambios en vivo. Con `conContactos`, también los teléfonos
 * (la base solo se los devuelve al coordinador general).
 */
export function usePuntos(conContactos: boolean) {
  const [puntos, setPuntos] = useState<Punto[]>([])
  const [contactos, setContactos] = useState<Map<string, ContactoPunto>>(new Map())
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const sb = supabase
    if (!sb) return
    let vigente = true

    async function cargarTodo() {
      const [p, c] = await Promise.all([
        sb!.from('puntos').select(COLUMNAS),
        conContactos
          ? sb!.from('contactos_privados').select('punto, telefono, consentimiento_fecha').not('punto', 'is', null)
          : Promise.resolve({ data: [], error: null }),
      ])
      if (!vigente) return
      if (p.error || c.error) { setError(mensajeError(p.error ?? c.error)); setCargando(false); return }
      setPuntos(p.data as Punto[])
      setContactos(new Map((c.data as ({ punto: string } & ContactoPunto)[]).map(x => [x.punto, x])))
      setError(''); setCargando(false)
    }

    const canal = sb.channel('mapa-puntos')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'puntos' }, cambio => {
        if (cambio.eventType === 'DELETE') {
          const id = (cambio.old as { id?: string }).id
          setPuntos(ps => ps.filter(p => p.id !== id))
        } else {
          const nuevo = cambio.new as Punto
          setPuntos(ps => [...ps.filter(p => p.id !== nuevo.id), nuevo])
        }
      })
    if (conContactos) {
      canal.on('postgres_changes', { event: '*', schema: 'public', table: 'contactos_privados' }, () => {
        setVersion(v => v + 1)
      })
    }
    // Al (re)conectar se vuelve a cargar todo, por si se perdieron cambios sin señal.
    canal.subscribe(estado => { if (estado === 'SUBSCRIBED') void cargarTodo() })
    void cargarTodo()

    return () => { vigente = false; void sb.removeChannel(canal) }
  }, [conContactos, version])

  return { puntos, contactos, error, cargando, recargar: () => setVersion(v => v + 1) }
}

/** Crea o actualiza un punto. El teléfono solo se manda si el usuario es coordinador general. */
export async function guardarPunto(
  datos: DatosPunto, id: string | null, contacto?: { telefono: string; consentimiento_fecha: string } | null,
): Promise<Punto> {
  if (!supabase) throw new Error('sin base')
  const r = id
    ? await supabase.from('puntos').update(datos).eq('id', id).select(COLUMNAS).single()
    : await supabase.from('puntos').insert(datos).select(COLUMNAS).single()
  if (r.error) throw r.error
  const punto = r.data as Punto
  if (contacto !== undefined) {
    const c = contacto
      ? await supabase.from('contactos_privados').upsert({ punto: punto.id, ...contacto }, { onConflict: 'punto' })
      : await supabase.from('contactos_privados').delete().eq('punto', punto.id)
    if (c.error) throw c.error
  }
  return punto
}

/** Borra un punto. Si la base no lo deja (RLS), no da error: se detecta porque no borró ninguna fila. */
export async function borrarPunto(id: string): Promise<void> {
  if (!supabase) throw new Error('sin base')
  const r = await supabase.from('puntos').delete().eq('id', id).select('id')
  if (r.error) throw r.error
  if (!r.data?.length) throw { code: '42501' }
}
