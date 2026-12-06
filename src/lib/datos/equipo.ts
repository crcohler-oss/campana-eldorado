import { useMemo } from 'react'
import { supabase } from '../supabase'
import { o, useConsulta } from './consulta'

/** id → nombre de la gente del equipo (para "cargado por" y responsables). Vacío para el lector. */
const pedirNombres = async () =>
  supabase ? o(await supabase.rpc('nombres_equipo')) as { id: string; nombre: string }[] : []

export function useNombresEquipo(): Map<string, string> {
  const { datos } = useConsulta(pedirNombres)
  return useMemo(() => new Map((datos ?? []).map(p => [p.id, p.nombre])), [datos])
}
