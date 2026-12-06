import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const clave = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** Cliente de Supabase, o null si faltan las variables de entorno (ver .env.example). */
export const supabase = url && clave ? createClient(url, clave) : null
