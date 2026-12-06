import { useMemo, useState } from 'react'
import { BarraFiltros, BarraTermometro, Etiqueta, Indicadores } from '../../componentes/modulo'
import { Aviso, Boton, Titulo } from '../../componentes/ui'
import {
  FILTROS_AGENDA, estadoVisible, filtroActividad, indicadoresAgenda, ordenarActividades, type Actividad,
} from '../../dominio/agenda'
import { fechaCorta, hoyLocal } from '../../dominio/fechas'
import { permisos as calcularPermisos } from '../../dominio/permisos'
import { textoBarrio } from '../../dominio/plano'
import { coincide } from '../../dominio/puntos'
import { textoResponsable } from '../../dominio/responsable'
import { descargarCsv } from '../../lib/csv'
import { useNombresEquipo } from '../../lib/datos/equipo'
import { useTablaEnVivo } from '../../lib/datos/tablas'
import { usePerfil } from '../../lib/sesion'
import { COLUMNAS_ACTIVIDADES } from './datos'
import FormActividad from './FormActividad'

const COLOR_ESTADO = { Planificada: 'ambar', Hecha: 'verde', Suspendida: 'gris', Vencida: 'rojo' } as const

export default function PaginaAgenda() {
  const perfil = usePerfil()
  const permisos = useMemo(() => calcularPermisos(perfil), [perfil])
  const hoy = hoyLocal()
  const { filas, error } = useTablaEnVivo<Actividad>('actividades', COLUMNAS_ACTIVIDADES)
  const equipo = useNombresEquipo()

  const [circuito, setCircuito] = useState(0)
  const [filtro, setFiltro] = useState(0)
  const [busqueda, setBusqueda] = useState('')
  const [editando, setEditando] = useState<{ a: Actividad | null; resultado?: boolean } | null>(null)

  const delCircuito = filas.filter(a => !circuito || a.circuito === circuito)
  const lista = ordenarActividades(delCircuito.filter(a => filtroActividad(filtro, a, hoy) && coincide(busqueda, [
    a.tipo, textoBarrio(a.barrio), a.pedidos, a.notas, textoResponsable(a, equipo), estadoVisible(a, hoy),
  ])))
  const ind = indicadoresAgenda(delCircuito, hoy)

  function csv() {
    descargarCsv('agenda', ['Fecha', 'Hora', 'Tipo', 'Estado', 'Barrio', 'Circuito', 'Responsable', 'Puertas', 'Contactos',
      'Nos apoyan', 'Indecisos', 'No nos apoyan', 'Qué pidieron', 'Notas'],
    lista.map(a => [a.fecha, a.hora?.slice(0, 5), a.tipo, estadoVisible(a, hoy), textoBarrio(a.barrio), a.circuito,
      textoResponsable(a, equipo), a.puertas, a.contactos, a.apoyan, a.indecisos, a.no_apoyan, a.pedidos, a.notas]))
  }

  return (
    <>
      <Titulo bajada="Planificá timbreos y reuniones. Al terminar, marcala como hecha y cargá puertas, contactos y cómo respondió la gente: es el termómetro de cada barrio.">
        Agenda de territorio
      </Titulo>
      <Indicadores items={[
        { valor: `${ind.hechasSemana} / ${ind.semana}`, texto: 'hechas / planificadas esta semana' },
        { valor: ind.puertasSemana, texto: 'puertas esta semana' },
        { valor: ind.contactosSemana, texto: 'contactos esta semana' },
        { valor: ind.vencidas, texto: 'planificadas vencidas', alerta: ind.vencidas > 0 },
      ]} />
      <BarraFiltros circuito={circuito} setCircuito={setCircuito} circuitos={permisos.circuitos}
        filtros={FILTROS_AGENDA} filtro={filtro} setFiltro={setFiltro} busqueda={busqueda} setBusqueda={setBusqueda} />
      <div className="mb-3 flex flex-wrap gap-2">
        <Boton onClick={() => setEditando({ a: null })}>+ Nueva actividad</Boton>
        <Boton variante="secundario" onClick={csv} disabled={!lista.length}>Descargar CSV</Boton>
      </div>
      {error && <div className="mb-3"><Aviso tipo="error">{error}</Aviso></div>}

      {lista.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
          {filas.length ? 'Nada coincide con el filtro.' : 'Todavía no hay actividades. Tocá "+ Nueva actividad" para cargar la primera.'}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {lista.map(a => {
            const est = estadoVisible(a, hoy)
            const resp = textoResponsable(a, equipo)
            return (
              <li key={a.id} className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="flex items-start justify-between gap-2">
                  <button type="button" onClick={() => setEditando({ a })} className="min-w-0 flex-1 text-left">
                    <span className="block font-bold">
                      {fechaCorta(a.fecha)}{a.hora && ` ${a.hora.slice(0, 5)}`} · {a.tipo ?? 'Actividad'}
                    </span>
                    <span className="block text-sm text-slate-600">
                      {textoBarrio(a.barrio) || 'sin barrio'} · Circ. {a.circuito}{resp && ` · ${resp}`}
                    </span>
                    {a.pedidos && <span className="block truncate text-xs text-slate-500">Pidieron: {a.pedidos}</span>}
                  </button>
                  {a.estado !== 'Hecha' && a.estado !== 'Suspendida' && (
                    <Boton variante="secundario" className="shrink-0 text-sm" onClick={() => setEditando({ a, resultado: true })}>
                      Cargar resultado
                    </Boton>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Etiqueta color={COLOR_ESTADO[est]}>{est}</Etiqueta>
                  {a.estado === 'Hecha' && (
                    <>
                      <span className="text-xs text-slate-600">{a.puertas ?? 0} puertas · {a.contactos ?? 0} contactos</span>
                      <BarraTermometro apoyan={a.apoyan ?? 0} indecisos={a.indecisos ?? 0} no={a.no_apoyan ?? 0} />
                    </>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {editando && (
        <FormActividad key={editando.a?.id ?? 'nueva'} actividad={editando.a} cargarResultado={editando.resultado}
          circuitoInicial={circuito} permisos={permisos} equipo={equipo} yo={perfil.id} alCerrar={() => setEditando(null)} />
      )}
    </>
  )
}
