import { HashRouter, Navigate, Route, Routes } from 'react-router'
import Marco from './Marco'
import { permisos as calcularPermisos } from './dominio/permisos'
import { secciones } from './dominio/roles'
import { useSesion } from './lib/sesion'
import Ingresar from './modulos/acceso/Ingresar'
import SinAcceso from './modulos/acceso/SinAcceso'
import PaginaAgenda from './modulos/agenda/PaginaAgenda'
import PaginaAjustes from './modulos/ajustes/PaginaAjustes'
import PaginaMapa from './modulos/mapa/PaginaMapa'
import PaginaMas from './modulos/mas/PaginaMas'
import MiPerfil from './modulos/perfil/MiPerfil'
import PaginaReclamos from './modulos/reclamos/PaginaReclamos'
import PaginaReferentes from './modulos/referentes/PaginaReferentes'
import PaginaTablero from './modulos/tablero/PaginaTablero'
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
  const p = calcularPermisos(actual.perfil)
  return (
    <HashRouter>
      <Routes>
        <Route element={<Marco />}>
          <Route index element={<PaginaTablero />} />
          {p.verModulos && (
            <>
              <Route path="mapa" element={<PaginaMapa />} />
              <Route path="referentes" element={<PaginaReferentes />} />
              <Route path="agenda" element={<PaginaAgenda />} />
              <Route path="reclamos" element={<PaginaReclamos />} />
            </>
          )}
          {s.usuarios && <Route path="usuarios" element={<Usuarios />} />}
          {s.ajustes && <Route path="ajustes" element={<PaginaAjustes />} />}
          <Route path="mas" element={<PaginaMas />} />
          <Route path="perfil" element={<MiPerfil />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
