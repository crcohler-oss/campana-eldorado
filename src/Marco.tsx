import { NavLink, Outlet, useLocation } from 'react-router'
import { permisos as calcularPermisos } from './dominio/permisos'
import { usePerfil } from './lib/sesion'

/** Estructura común: barra inferior en el celular, superior en pantallas grandes. */
export default function Marco() {
  const p = calcularPermisos(usePerfil())
  const { pathname } = useLocation()
  const enlaces = [
    { a: '/', texto: 'Tablero' },
    ...(p.verModulos ? [
      { a: '/mapa', texto: 'Mapa' },
      { a: '/agenda', texto: 'Agenda' },
      { a: '/reclamos', texto: 'Reclamos' },
      { a: '/referentes', texto: 'Referentes', soloAncho: true },
    ] : []),
    { a: '/mas', texto: 'Más', activo: ['/mas', '/usuarios', '/ajustes', '/perfil'].includes(pathname) },
  ]
  return (
    <div className="flex min-h-full flex-col">
      <main className="mx-auto w-full max-w-3xl flex-1 p-4 pb-24 md:pb-4 md:pt-20">
        <Outlet />
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-[900] border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]
        md:top-0 md:bottom-auto md:border-t-0 md:border-b" aria-label="Secciones">
        <ul className="mx-auto flex max-w-3xl">
          {enlaces.map(e => (
            <li key={e.a} className={'flex-1' + ('soloAncho' in e ? ' hidden md:block' : '')}>
              <NavLink to={e.a} end
                className={({ isActive }) => 'flex min-h-14 items-center justify-center text-sm font-semibold ' +
                  (isActive || ('activo' in e && e.activo) ? 'text-slate-900 underline decoration-2 underline-offset-4' : 'text-slate-500')}>
                {e.texto}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
