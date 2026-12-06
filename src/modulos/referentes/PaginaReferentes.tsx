import { useMemo, useState } from 'react'
import { BarraFiltros, Etiqueta, Indicadores } from '../../componentes/modulo'
import { textoResponsable } from '../../dominio/responsable'
import { Aviso, Boton, Titulo } from '../../componentes/ui'
import { hoyLocal } from '../../dominio/fechas'
import { permisos as calcularPermisos } from '../../dominio/permisos'
import { textoBarrio } from '../../dominio/plano'
import { coincide } from '../../dominio/puntos'
import {
  FILTROS_REFERENTES, estadoContacto, filtroReferente, indicadoresReferentes, ordenarReferentes, type Referente,
} from '../../dominio/referentes'
import { descargarCsv } from '../../lib/csv'
import { useNombresEquipo } from '../../lib/datos/equipo'
import { useContactos, useTablaEnVivo } from '../../lib/datos/tablas'
import { mensajeError } from '../../lib/errores'
import { usePerfil } from '../../lib/sesion'
import { COLUMNAS_REFERENTES, contactarHoy } from './datos'
import FormReferente from './FormReferente'

export default function PaginaReferentes() {
  const perfil = usePerfil()
  const permisos = useMemo(() => calcularPermisos(perfil), [perfil])
  const hoy = hoyLocal()
  const { filas, error } = useTablaEnVivo<Referente>('referentes', COLUMNAS_REFERENTES)
  const { contactos } = useContactos('referente', permisos.telefonos)
  const equipo = useNombresEquipo()

  const [circuito, setCircuito] = useState(0)
  const [filtro, setFiltro] = useState(0)
  const [busqueda, setBusqueda] = useState('')
  const [editando, setEditando] = useState<Referente | 'nuevo' | null>(null)
  const [aviso, setAviso] = useState('')

  const delCircuito = filas.filter(r => !circuito || r.circuito === circuito)
  const lista = ordenarReferentes(delCircuito.filter(r => filtroReferente(filtro, r, hoy) && coincide(busqueda, [
    r.nombre, textoBarrio(r.barrio), r.manzanas, r.notas, r.compromiso, textoResponsable(r, equipo),
    contactos.get(r.id)?.telefono,
  ])))
  const ind = indicadoresReferentes(delCircuito, hoy)
  const puedeCrear = permisos.circuitos.some(c => permisos.editarReferentes(c))

  async function contacteHoy(r: Referente) {
    try { await contactarHoy(r.id, hoy) } catch (e) { setAviso(mensajeError(e)) }
  }

  function csv() {
    descargarCsv('referentes', ['Nombre', 'Barrio', 'Circuito', 'Manzanas', 'Familias', 'Compromiso',
      ...(permisos.telefonos ? ['Teléfono'] : []), 'Responsable', 'Último contacto', 'Consentimiento', 'Notas'],
    lista.map(r => [r.nombre, textoBarrio(r.barrio), r.circuito, r.manzanas, r.familias, r.compromiso,
      ...(permisos.telefonos ? [contactos.get(r.id)?.telefono] : []), textoResponsable(r, equipo), r.ultimo_contacto,
      r.consentimiento_fecha, r.notas]))
  }

  return (
    <>
      <Titulo bajada="Quién trabaja cada barrio y cuándo fue el último contacto. Más de 15 días sin contacto, en rojo.">
        Referentes
      </Titulo>
      <Indicadores items={[
        { valor: ind.total, texto: 'referentes' },
        { valor: ind.activos, texto: 'activos (15 días o menos)' },
        { valor: ind.paraLlamar, texto: 'para llamar ya', alerta: ind.paraLlamar > 0 },
        { valor: ind.familias, texto: 'familias alcanzadas' },
      ]} />
      <BarraFiltros circuito={circuito} setCircuito={setCircuito} circuitos={permisos.circuitos}
        filtros={FILTROS_REFERENTES} filtro={filtro} setFiltro={setFiltro} busqueda={busqueda} setBusqueda={setBusqueda} />
      <div className="mb-3 flex flex-wrap gap-2">
        {puedeCrear && <Boton onClick={() => setEditando('nuevo')}>+ Nuevo referente</Boton>}
        <Boton variante="secundario" onClick={csv} disabled={!lista.length}>Descargar CSV</Boton>
      </div>
      {(error || aviso) && <div className="mb-3"><Aviso tipo="error">{error || aviso}</Aviso></div>}

      {lista.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
          {filas.length ? 'Nada coincide con el filtro.' : 'Todavía no hay referentes cargados.'}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {lista.map(r => {
            const est = estadoContacto(r.ultimo_contacto, hoy)
            const editable = permisos.editarReferentes(r.circuito)
            const tel = contactos.get(r.id)?.telefono
            return (
              <li key={r.id} className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="flex items-start justify-between gap-2">
                  <button type="button" disabled={!editable} onClick={() => setEditando(r)} className="min-w-0 flex-1 text-left">
                    <span className="block font-bold">{r.nombre}</span>
                    <span className="block text-sm text-slate-600">
                      {textoBarrio(r.barrio) || 'sin barrio'} · Circ. {r.circuito}
                      {r.familias != null && ` · ${r.familias} familias`}
                    </span>
                    {(r.manzanas || textoResponsable(r, equipo)) && (
                      <span className="block truncate text-xs text-slate-500">
                        {[r.manzanas, textoResponsable(r, equipo) && `Resp.: ${textoResponsable(r, equipo)}`].filter(Boolean).join(' · ')}
                      </span>
                    )}
                  </button>
                  {editable && (
                    <Boton variante="secundario" className="shrink-0 text-sm" onClick={() => void contacteHoy(r)}
                      disabled={r.ultimo_contacto === hoy}>
                      {r.ultimo_contacto === hoy ? '✓ Hoy' : 'Contacté hoy'}
                    </Boton>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <Etiqueta color={est.color}>{est.texto}</Etiqueta>
                  {r.compromiso && (
                    <Etiqueta color={r.compromiso === 'Alto' ? 'verde' : r.compromiso === 'Bajo' ? 'rojo' : 'ambar'}>
                      Compromiso {r.compromiso.toLowerCase()}
                    </Etiqueta>
                  )}
                  {!r.consentimiento_fecha && <Etiqueta color="rojo">Sin consentimiento registrado</Etiqueta>}
                  {tel && <a href={`tel:${tel}`} className="text-sm font-semibold underline">{tel}</a>}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {editando && (
        <FormReferente key={editando === 'nuevo' ? 'nuevo' : editando.id} referente={editando === 'nuevo' ? null : editando}
          circuitoInicial={circuito} permisos={permisos} equipo={equipo}
          contacto={editando === 'nuevo' ? undefined : contactos.get(editando.id)} alCerrar={() => setEditando(null)} />
      )}
    </>
  )
}
