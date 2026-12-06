import { Link } from 'react-router'
import { Boton, Titulo } from '../../componentes/ui'
import { permisos as calcularPermisos } from '../../dominio/permisos'
import { NOMBRE_ROL, secciones } from '../../dominio/roles'
import { usePerfil, useSesion } from '../../lib/sesion'

export default function PaginaMas() {
  const perfil = usePerfil()
  const { salir } = useSesion()
  const s = secciones(perfil.rol)
  const p = calcularPermisos(perfil)
  const enlaces = [
    ...(p.verModulos ? [{ a: '/referentes', t: 'Referentes', d: 'Quién trabaja cada barrio' }] : []),
    ...(s.usuarios ? [{ a: '/usuarios', t: 'Usuarios', d: 'Invitar gente y asignar roles' }] : []),
    ...(s.ajustes ? [{ a: '/ajustes', t: 'Ajustes', d: 'Pesos de la prioridad semanal' }] : []),
    { a: '/perfil', t: 'Mi perfil', d: `${perfil.nombre} · ${NOMBRE_ROL[perfil.rol]}` },
  ]
  return (
    <>
      <Titulo>Más</Titulo>
      <ul className="mb-4 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
        {enlaces.map(e => (
          <li key={e.a}>
            <Link to={e.a} className="flex min-h-14 flex-col justify-center px-4 py-2">
              <span className="font-semibold">{e.t}</span>
              <span className="text-sm text-slate-500">{e.d}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Boton variante="secundario" onClick={() => void salir()}>Salir</Boton>
    </>
  )
}
