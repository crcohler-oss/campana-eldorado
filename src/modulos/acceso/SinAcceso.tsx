import { Boton } from '../../componentes/ui'
import { useSesion } from '../../lib/sesion'

/** Entró con el link pero no tiene perfil activo: no fue invitado o lo dieron de baja. */
export default function SinAcceso({ email }: { email: string }) {
  const { salir, recargarPerfil } = useSesion()
  return (
    <main className="mx-auto flex min-h-full max-w-sm flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-extrabold tracking-tight">Todavía no tenés acceso</h1>
      <p className="text-slate-600">
        Entraste como <b>{email}</b>, pero ese email no está invitado o la cuenta está dada de baja. Pedile al
        coordinador general que te invite con este email y después tocá "Ya me invitaron".
      </p>
      <Boton onClick={() => void recargarPerfil()}>Ya me invitaron</Boton>
      <Boton variante="secundario" onClick={() => void salir()}>Salir</Boton>
    </main>
  )
}
