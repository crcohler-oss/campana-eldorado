import { useState, type FormEvent } from 'react'
import { Aviso, Boton, Campo, Entrada, Tarjeta, Titulo } from '../../componentes/ui'
import { DESCRIPCION_ROL, NOMBRE_ROL, textoCircuitos } from '../../dominio/roles'
import { mensajeError } from '../../lib/errores'
import { usePerfil, useSesion } from '../../lib/sesion'
import { supabase } from '../../lib/supabase'

export default function MiPerfil() {
  const perfil = usePerfil()
  const { actual, recargarPerfil, salir } = useSesion()
  const [nombre, setNombre] = useState(perfil.nombre)
  const [msj, setMsj] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!supabase || !nombre.trim()) return
    const { error } = await supabase.from('perfiles').update({ nombre: nombre.trim() }).eq('id', perfil.id)
    setMsj(error ? { tipo: 'error', texto: mensajeError(error) } : { tipo: 'ok', texto: 'Guardado.' })
    if (!error) await recargarPerfil()
  }

  return (
    <>
      <Titulo>Mi perfil</Titulo>
      <div className="flex flex-col gap-4">
        <Tarjeta>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-slate-500">Email</dt><dd>{actual.estado === 'listo' && actual.email}</dd>
            <dt className="text-slate-500">Rol</dt><dd>{NOMBRE_ROL[perfil.rol]}</dd>
            <dt className="text-slate-500">Circuitos</dt><dd>{textoCircuitos(perfil)}</dd>
          </dl>
          <p className="mt-3 text-sm text-slate-600">{DESCRIPCION_ROL[perfil.rol]}</p>
        </Tarjeta>
        <Tarjeta>
          <form onSubmit={guardar} className="flex flex-col gap-3">
            <Campo etiqueta="Nombre que ve el equipo">
              <Entrada value={nombre} onChange={e => setNombre(e.target.value)} required />
            </Campo>
            {msj && <Aviso tipo={msj.tipo}>{msj.texto}</Aviso>}
            <Boton type="submit" disabled={nombre.trim() === perfil.nombre}>Guardar</Boton>
          </form>
        </Tarjeta>
        <Boton variante="secundario" onClick={() => void salir()}>Salir</Boton>
      </div>
    </>
  )
}
