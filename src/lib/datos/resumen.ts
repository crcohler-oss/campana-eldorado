import type { ConteoTipos } from '../../dominio/puntos'
import { supabase } from '../supabase'
import { o, useConsulta } from './consulta'

/** Una fila de resumen_circuitos(): solo números agregados por circuito. */
export interface ResumenCircuito {
  circuito: number
  puntos_por_tipo: ConteoTipos
  votantes_aprox: number
  referentes_total: number
  referentes_activos: number
  referentes_para_llamar: number
  familias: number
  actividades_hechas_semana: number
  actividades_planif_semana: number
  actividades_semana: number
  actividades_vencidas: number
  puertas_semana: number
  contactos_semana: number
  reclamos_abiertos: number
  reclamos_abiertos_30: number
  reclamos_resueltos_mes: number
  apoyan_30: number
  indecisos_30: number
  no_apoyan_30: number
}

const pedirResumen = async () =>
  supabase ? o(await supabase.rpc('resumen_circuitos')) as ResumenCircuito[] : []

export function useResumen() {
  return useConsulta(pedirResumen)
}
