import { HashRouter, Navigate, Route, Routes } from 'react-router'
import Marco from './Marco'
import { secciones } from './dominio/roles'
import { useSesion } from './lib/sesion'
import Ingresar from './modulos/acceso/Ingresar'
import SinAcceso from './modulos/acceso/SinAcceso'
import Inicio from './modulos/inicio/Inicio'
import PaginaMapa from './modulos/mapa/PaginaMapa'
import MiPerfil from './modulos/perfil/MiPerfil'
import Usuarios from './modulos/usuarios/Usuarios'

export default function App() {
  const { actual } = useSesion()

  switch (actual.estado) {
    case 'sin_configurar':
      return (
        <main className="mx-auto max-w-md p-6">
          <h1 className="text-2xl font-extrabold">Falta configurar la base</h1>
          <p className="mt-2 text-slate-600">Copiá <code>.env.example</code> a <code>.env.local</code> y completá los datos de Supabase.</p>
        </main>
      )
    case 'cargando':
      return <p className="p-6 text-slate-500" role="status">Cargando…</p>
    case 'sin_sesion':
      return <Ingresar />
    case 'sin_perfil':
      return <SinAcceso email={actual.email} />
  }

  const s = secciones(actual.perfil.rol)
  return (
    <HashRouter>
      <Routes>
        <Route element={<Marco />}>
          <Route index element={<Inicio />} />
          {s.mapa && <Route path="mapa" element={<PaginaMapa />} />}
          <Route path="perfil" element={<MiPerfil />} />
          {s.usuarios && <Route path="usuarios" element={<Usuarios />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
