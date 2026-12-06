import { supabase } from './lib/supabase'

export default function App() {
  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-extrabold tracking-tight">Campaña Eldorado</h1>
      <p className="text-slate-600">
        Sistema interno del equipo de campaña. Acá van a estar el mapa, los referentes, la agenda, los reclamos y el
        tablero semanal.
      </p>
      <p className="rounded-lg border border-slate-200 bg-white p-3 text-sm">
        {supabase
          ? 'Conectado a la base.'
          : 'Falta configurar la base: copiá .env.example a .env.local y completá los datos de Supabase.'}
      </p>
    </main>
  )
}
