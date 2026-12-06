import { useCallback, useEffect, useState } from 'react'
import { mensajeError } from '../errores'

export interface Consulta<T> {
  datos: T | undefined
  error: string
  cargando: boolean
  recargar: () => void
}

/**
 * Ejecuta una consulta asíncrona al montar y cada vez que se pide recargar.
 * `pedir` tiene que ser estable (definida fuera del componente o con useCallback).
 */
export function useConsulta<T>(pedir: () => Promise<T>): Consulta<T> {
  const [version, setVersion] = useState(0)
  const [estado, setEstado] = useState<{ datos?: T; error: string; version: number }>({ error: '', version: -1 })

  useEffect(() => {
    let vigente = true
    pedir().then(
      datos => { if (vigente) setEstado({ datos, error: '', version }) },
      e => { if (vigente) setEstado(prev => ({ ...prev, error: mensajeError(e), version })) },
    )
    return () => { vigente = false }
  }, [version, pedir])

  const recargar = useCallback(() => setVersion(v => v + 1), [])
  return { datos: estado.datos, error: estado.error, cargando: estado.version !== version, recargar }
}

/** Para respuestas de Supabase: devuelve data o lanza el error. */
export function o<T>(r: { data: T | null; error: unknown }): T {
  if (r.error) throw r.error
  return r.data as T
}
