import { NavLink, Outlet } from 'react-router'
import { secciones } from './dominio/roles'
import { usePerfil } from './lib/sesion'

/** Estructura común: barra inferior en el celular, superior en pantallas grandes. */
export default function Marco() {
  const perfil = usePerfil()
  const s = secciones(perfil.rol)
  const enlaces = [
    { a: '/', texto: 'Inicio' },
    ...(s.mapa ? [{ a: '/mapa', texto: 'Mapa' }] : []),
    ...(s.usuarios ? [{ a: '/usuarios', texto: 'Usuarios' }] : []),
    { a: '/perfil', texto: 'Mi perfil' },
  ]
  return (
    <div className="flex min-h-full flex-col">
      <main className="mx-auto w-full max-w-3xl flex-1 p-4 pb-24 md:pb-4 md:pt-20">
        <Outlet />
      </main>
      <nav className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]
        md:top-0 md:bottom-auto md:border-t-0 md:border-b" aria-label="Secciones">
        <ul className="mx-auto flex max-w-3xl">
          {enlaces.map(e => (
            <li key={e.a} className="flex-1">
              <NavLink to={e.a} end
                className={({ isActive }) => 'flex min-h-14 items-center justify-center text-sm font-semibold ' +
                  (isActive ? 'text-slate-900 underline decoration-2 underline-offset-4' : 'text-slate-500')}>
                {e.texto}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
