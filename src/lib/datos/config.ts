import { leerPesos, type Pesos } from '../../dominio/tablero'
import { supabase } from '../supabase'
import { o, useConsulta } from './consulta'

export interface Config { pesos: Pesos; etapaElectoral: boolean }

const pedirConfig = async (): Promise<Config> => {
  const filas = supabase ? o(await supabase.from('config').select('clave, valor')) as { clave: string; valor: unknown }[] : []
  const v = (k: string) => filas.find(f => f.clave === k)?.valor
  return { pesos: leerPesos(v('pesos_prioridad')), etapaElectoral: v('etapa_electoral') === true }
}

export const useConfig = () => useConsulta(pedirConfig)

/** Solo el coordinador general puede (RLS). Si la base no lo deja, no actualiza ninguna fila: se avisa. */
export async function guardarConfig(clave: 'pesos_prioridad' | 'etapa_electoral', valor: unknown) {
  if (!supabase) throw new Error('sin base')
  const r = await supabase.from('config').update({ valor }).eq('clave', clave).select('clave')
  if (r.error) throw r.error
  if (!r.data?.length) throw { code: '42501' }
}
