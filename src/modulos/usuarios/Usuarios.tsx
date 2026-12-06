import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Aviso, Boton, Campo, ElegirCircuitos, Entrada, Selector, Tarjeta, Titulo } from '../../componentes/ui'
import {
  CIRCUITOS, DESCRIPCION_ROL, NOMBRE_ROL, ROLES, necesitaCircuitos, textoCircuitos, validarInvitacion,
  type Invitacion, type Perfil, type Rol,
} from '../../dominio/roles'
import { mensajeError } from '../../lib/errores'
import { usePerfil } from '../../lib/sesion'
import { supabase } from '../../lib/supabase'

/** Gestión de usuarios: solo coordinador general (la base lo exige; la ruta tampoco se muestra a otros). */
export default function Usuarios() {
  const yo = usePerfil()
  const [perfiles, setPerfiles] = useState<Perfil[]>([])
  const [pendientes, setPendientes] = useState<Invitacion[]>([])
  const [error, setError] = useState('')

  const [version, setVersion] = useState(0)
  const cargar = useCallback(async () => setVersion(v => v + 1), [])

  useEffect(() => {
    if (!supabase) return
    let vigente = true
    Promise.all([
      supabase.from('perfiles').select('id, nombre, email, rol, circuitos, activo').order('nombre'),
      supabase.from('invitaciones').select('email, nombre, rol, circuitos, usada_en').is('usada_en', null).order('email'),
    ]).then(([p, i]) => {
      if (!vigente) return
      if (p.error || i.error) { setError(mensajeError(p.error ?? i.error)); return }
      setPerfiles(p.data as Perfil[]); setPendientes(i.data as Invitacion[]); setError('')
    })
    return () => { vigente = false }
  }, [version])

  async function anular(email: string) {
    if (!supabase || !confirm(`¿Anular la invitación de ${email}?`)) return
    const { error } = await supabase.from('invitaciones').delete().eq('email', email)
    if (error) setError(mensajeError(error)); else void cargar()
  }

  return (
    <>
      <Titulo bajada="Invitá gente por email. Al entrar por primera vez con el link, queda con el rol que le diste.">
        Usuarios
      </Titulo>
      <div className="flex flex-col gap-4">
        {error && <Aviso tipo="error">{error}</Aviso>}
        <FormInvitar alInvitar={cargar} />

        {pendientes.length > 0 && (
          <Tarjeta>
            <h2 className="mb-2 font-bold">Invitaciones pendientes</h2>
            <ul className="divide-y divide-slate-100">
              {pendientes.map(i => (
                <li key={i.email} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{i.nombre}</div>
                    <div className="truncate text-sm text-slate-500">
                      {i.email} · {NOMBRE_ROL[i.rol]} · {textoCircuitos(i)}
                    </div>
                  </div>
                  <Boton variante="peligro" onClick={() => void anular(i.email)}>Anular</Boton>
                </li>
              ))}
            </ul>
          </Tarjeta>
        )}

        <Tarjeta>
          <h2 className="mb-2 font-bold">Equipo ({perfiles.filter(p => p.activo).length} activos)</h2>
          <ul className="divide-y divide-slate-100">
            {perfiles.map(p => <FilaPerfil key={p.id} perfil={p} esYo={p.id === yo.id} alGuardar={cargar} />)}
          </ul>
        </Tarjeta>
      </div>
    </>
  )
}

function FormInvitar({ alInvitar }: { alInvitar: () => Promise<void> }) {
  const [email, setEmail] = useState('')
  const [nombre, setNombre] = useState('')
  const [rol, setRol] = useState<Rol>('referente')
  const [circuitos, setCircuitos] = useState<number[]>([])
  const [msj, setMsj] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)

  async function invitar(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    const v = validarInvitacion({ email, nombre, rol, circuitos })
    if (!v.ok) { setMsj({ tipo: 'error', texto: v.errores.join(' ') }); return }
    const { error } = await supabase.from('invitaciones').insert(v.datos)
    if (error) { setMsj({ tipo: 'error', texto: mensajeError(error) }); return }
    setMsj({ tipo: 'ok', texto: `Invitación cargada. Avisale a ${v.datos.nombre} que entre con ${v.datos.email}.` })
    setEmail(''); setNombre(''); setCircuitos([])
    await alInvitar()
  }

  return (
    <Tarjeta>
      <h2 className="mb-3 font-bold">Invitar a alguien</h2>
      <form onSubmit={invitar} className="flex flex-col gap-3">
        <Campo etiqueta="Email">
          <Entrada type="email" required value={email} onChange={e => setEmail(e.target.value)} inputMode="email" />
        </Campo>
        <Campo etiqueta="Nombre">
          <Entrada required value={nombre} onChange={e => setNombre(e.target.value)} />
        </Campo>
        <CamposRol rol={rol} setRol={setRol} circuitos={circuitos} setCircuitos={setCircuitos} />
        {msj && <Aviso tipo={msj.tipo}>{msj.texto}</Aviso>}
        <Boton type="submit">Invitar</Boton>
      </form>
    </Tarjeta>
  )
}

function CamposRol({ rol, setRol, circuitos, setCircuitos }: {
  rol: Rol; setRol: (r: Rol) => void; circuitos: number[]; setCircuitos: (c: number[]) => void
}) {
  return (
    <>
      <Campo etiqueta="Rol" ayuda={DESCRIPCION_ROL[rol]}>
        <Selector value={rol} onChange={e => setRol(e.target.value as Rol)}>
          {ROLES.map(r => <option key={r} value={r}>{NOMBRE_ROL[r]}</option>)}
        </Selector>
      </Campo>
      {necesitaCircuitos(rol) && (
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-sm font-semibold text-slate-700">Circuitos</legend>
          <ElegirCircuitos valor={circuitos} onChange={setCircuitos} circuitos={CIRCUITOS} />
        </fieldset>
      )}
    </>
  )
}

function FilaPerfil({ perfil, esYo, alGuardar }: { perfil: Perfil; esYo: boolean; alGuardar: () => Promise<void> }) {
  const [editando, setEditando] = useState(false)
  const [rol, setRol] = useState<Rol>(perfil.rol)
  const [circuitos, setCircuitos] = useState<number[]>(perfil.circuitos)
  const [error, setError] = useState('')

  async function guardar(cambios: Partial<Perfil>) {
    if (!supabase) return
    const { error } = await supabase.from('perfiles').update(cambios).eq('id', perfil.id)
    if (error) { setError(mensajeError(error)); return }
    setError(''); setEditando(false)
    await alGuardar()
  }

  function guardarRol(e: FormEvent) {
    e.preventDefault()
    const c = necesitaCircuitos(rol) ? [...circuitos].sort((a, b) => a - b) : []
    if (necesitaCircuitos(rol) && c.length === 0) { setError('Asigná al menos un circuito.'); return }
    void guardar({ rol, circuitos: c })
  }

  return (
    <li className="py-2">
      <div className="flex items-center justify-between gap-2">
        <div className={perfil.activo ? 'min-w-0' : 'min-w-0 opacity-50'}>
          <div className="truncate font-semibold">{perfil.nombre}{esYo && ' (vos)'}{!perfil.activo && ' · dado de baja'}</div>
          <div className="truncate text-sm text-slate-500">
            {perfil.email ?? 'sin email'} · {NOMBRE_ROL[perfil.rol]} · {textoCircuitos(perfil)}
          </div>
        </div>
        {!editando && <Boton variante="secundario" onClick={() => setEditando(true)}>Editar</Boton>}
      </div>
      {editando && (
        <form onSubmit={guardarRol} className="mt-3 flex flex-col gap-3">
          <CamposRol rol={rol} setRol={setRol} circuitos={circuitos} setCircuitos={setCircuitos} />
          {error && <Aviso tipo="error">{error}</Aviso>}
          <div className="flex flex-wrap gap-2">
            <Boton type="submit">Guardar</Boton>
            <Boton type="button" variante="secundario" onClick={() => { setEditando(false); setError('') }}>Cancelar</Boton>
            {!esYo && (
              <Boton type="button" variante={perfil.activo ? 'peligro' : 'secundario'}
                onClick={() => void guardar({ activo: !perfil.activo })}>
                {perfil.activo ? 'Dar de baja' : 'Reactivar'}
              </Boton>
            )}
          </div>
        </form>
      )}
    </li>
  )
}
