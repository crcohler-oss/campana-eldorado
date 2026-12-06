import { useState, type FormEvent } from 'react'
import { Aviso, Boton, Campo, Entrada } from '../../componentes/ui'
import { mensajeError } from '../../lib/errores'
import { supabase } from '../../lib/supabase'

/** Ingreso con link por mail (sin contraseña). Solo tienen acceso los emails invitados. */
export default function Ingresar() {
  const [email, setEmail] = useState('')
  const [estado, setEstado] = useState<'inicio' | 'enviando' | 'enviado'>('inicio')
  const [error, setError] = useState('')

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setEstado('enviando'); setError('')
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: window.location.origin + window.location.pathname },
    })
    if (error) { setError(mensajeError(error)); setEstado('inicio') } else setEstado('enviado')
  }

  return (
    <main className="mx-auto flex min-h-full max-w-sm flex-col justify-center gap-5 p-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Campaña Eldorado</h1>
        <p className="mt-1 text-slate-600">Sistema interno del equipo. Entrás con un link que te llega al mail.</p>
      </div>
      {estado === 'enviado' ? (
        <Aviso tipo="ok">
          Listo. Revisá tu mail ({email.trim().toLowerCase()}) y tocá el link para entrar. Si no llega en unos
          minutos, mirá en spam.
        </Aviso>
      ) : (
        <form onSubmit={enviar} className="flex flex-col gap-4">
          <Campo etiqueta="Tu email">
            <Entrada type="email" required autoComplete="email" inputMode="email" value={email}
              onChange={e => setEmail(e.target.value)} placeholder="nombre@ejemplo.com" />
          </Campo>
          {error && <Aviso tipo="error">{error}</Aviso>}
          <Boton type="submit" disabled={estado === 'enviando'}>
            {estado === 'enviando' ? 'Enviando…' : 'Mandame el link'}
          </Boton>
        </form>
      )}
      <p className="text-sm text-slate-500">
        Si es la primera vez, pedile al coordinador general que te invite con este mismo email.
      </p>
    </main>
  )
}
