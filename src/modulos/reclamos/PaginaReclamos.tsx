import { useMemo, useState } from 'react'
import { BarraFiltros, Etiqueta, Indicadores } from '../../componentes/modulo'
import { Aviso, Boton, Titulo } from '../../componentes/ui'
import { fechaCorta, hoyLocal } from '../../dominio/fechas'
import { permisos as calcularPermisos } from '../../dominio/permisos'
import { textoBarrio } from '../../dominio/plano'
import { coincide } from '../../dominio/puntos'
import {
  FILTROS_RECLAMOS, avanzar, diasAbierto, filtroReclamo, indicadoresReclamos, ordenarReclamos, type Reclamo,
} from '../../dominio/reclamos'
import { textoResponsable } from '../../dominio/responsable'
import { descargarCsv } from '../../lib/csv'
import { useNombresEquipo } from '../../lib/datos/equipo'
import { useTablaEnVivo } from '../../lib/datos/tablas'
import { mensajeError } from '../../lib/errores'
import { usePerfil } from '../../lib/sesion'
import { COLUMNAS_RECLAMOS, guardarReclamo } from './datos'
import FormReclamo from './FormReclamo'

const COLOR_ESTADO = { 'Relevado': 'ambar', 'En gestión': 'ambar', 'Resuelto': 'verde', 'Sin solución por ahora': 'gris' } as const

export default function PaginaReclamos() {
  const perfil = usePerfil()
  const permisos = useMemo(() => calcularPermisos(perfil), [perfil])
  const hoy = hoyLocal()
  const { filas, error } = useTablaEnVivo<Reclamo>('reclamos', COLUMNAS_RECLAMOS)
  const equipo = useNombresEquipo()

  const [circuito, setCircuito] = useState(0)
  const [filtro, setFiltro] = useState(1)   // por defecto, los abiertos
  const [busqueda, setBusqueda] = useState('')
  const [editando, setEditando] = useState<Reclamo | 'nuevo' | null>(null)
  const [aviso, setAviso] = useState('')

  const delCircuito = filas.filter(r => !circuito || r.circuito === circuito)
  const lista = ordenarReclamos(delCircuito.filter(r => filtroReclamo(filtro, r, hoy) && coincide(busqueda, [
    r.tema, textoBarrio(r.barrio), r.descripcion, r.planteado_por, r.respuesta, r.estado, textoResponsable(r, equipo),
  ])))
  const ind = indicadoresReclamos(delCircuito, hoy)

  async function avanzarReclamo(r: Reclamo) {
    const a = avanzar(r, hoy)
    if (!a) return
    try { await guardarReclamo(a.cambios, r.id) } catch (e) { setAviso(mensajeError(e)) }
  }

  function csv() {
    descargarCsv('reclamos', ['Fecha', 'Tema', 'Barrio', 'Circuito', 'Qué se pide', 'Quién lo planteó', 'Estado',
      'Responsable', 'Qué se respondió', 'Fecha de resolución', 'Días abierto'],
    lista.map(r => [r.fecha, r.tema, textoBarrio(r.barrio), r.circuito, r.descripcion, r.planteado_por, r.estado,
      textoResponsable(r, equipo), r.respuesta, r.fecha_resolucion, diasAbierto(r, hoy)]))
  }

  return (
    <>
      <Titulo bajada="Cada necesidad del barrio con su responsable y su estado. Es lo que permite volver al barrio con una respuesta.">
        Reclamos y compromisos
      </Titulo>
      <Indicadores items={[
        { valor: ind.relevados, texto: 'relevados' },
        { valor: ind.enGestion, texto: 'en gestión' },
        { valor: ind.resueltos, texto: 'resueltos' },
        { valor: ind.abiertos30, texto: 'abiertos hace +30 días', alerta: ind.abiertos30 > 0 },
      ]} />
      <BarraFiltros circuito={circuito} setCircuito={setCircuito} circuitos={permisos.circuitos}
        filtros={FILTROS_RECLAMOS} filtro={filtro} setFiltro={setFiltro} busqueda={busqueda} setBusqueda={setBusqueda} />
      <div className="mb-3 flex flex-wrap gap-2">
        <Boton onClick={() => setEditando('nuevo')}>+ Nuevo reclamo</Boton>
        <Boton variante="secundario" onClick={csv} disabled={!lista.length}>Descargar CSV</Boton>
      </div>
      {(error || aviso) && <div className="mb-3"><Aviso tipo="error">{error || aviso}</Aviso></div>}

      {lista.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
          {filas.length ? 'Nada coincide con el filtro.' : 'Todavía no hay reclamos cargados.'}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {lista.map(r => {
            const dias = diasAbierto(r, hoy)
            const sig = avanzar(r, hoy)
            const resp = textoResponsable(r, equipo)
            return (
              <li key={r.id} className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="flex items-start justify-between gap-2">
                  <button type="button" onClick={() => setEditando(r)} className="min-w-0 flex-1 text-left">
                    <span className="block font-bold">{r.tema ?? 'Reclamo'} · {textoBarrio(r.barrio) || 'sin barrio'}</span>
                    <span className="line-clamp-2 block text-sm text-slate-700">{r.descripcion}</span>
                    <span className="block text-xs text-slate-500">
                      {fechaCorta(r.fecha)} · Circ. {r.circuito}{resp && ` · Resp.: ${resp}`}
                    </span>
                    {r.respuesta && <span className="block truncate text-xs text-slate-600">Respuesta: {r.respuesta}</span>}
                  </button>
                  {sig && <Boton variante="secundario" className="shrink-0 text-sm" onClick={() => void avanzarReclamo(r)}>{sig.texto}</Boton>}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Etiqueta color={COLOR_ESTADO[r.estado]}>{r.estado}</Etiqueta>
                  {dias != null && <Etiqueta color={dias > 30 ? 'rojo' : 'gris'}>{dias} {dias === 1 ? 'día' : 'días'} abierto</Etiqueta>}
                  {r.fecha_resolucion && <Etiqueta color="verde">Resuelto el {fechaCorta(r.fecha_resolucion)}</Etiqueta>}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {editando && (
        <FormReclamo key={editando === 'nuevo' ? 'nuevo' : editando.id} reclamo={editando === 'nuevo' ? null : editando}
          circuitoInicial={circuito} permisos={permisos} equipo={equipo} alCerrar={() => setEditando(null)} />
      )}
    </>
  )
}
