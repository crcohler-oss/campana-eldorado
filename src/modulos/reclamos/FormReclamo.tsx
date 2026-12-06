import { useState, type FormEvent } from 'react'
import { AreaTexto, BotonBorrar, CampoResponsable, CamposBarrioCircuito, Hoja } from '../../componentes/modulo'
import { Aviso, Boton, Campo, Entrada, Selector } from '../../componentes/ui'
import { fechaCorta, hoyLocal } from '../../dominio/fechas'
import type { Permisos } from '../../dominio/permisos'
import { ESTADOS_RECLAMO, TEMAS, type EstadoReclamo, type Reclamo } from '../../dominio/reclamos'
import { mensajeError } from '../../lib/errores'
import { borrarReclamo, guardarReclamo } from './datos'

export default function FormReclamo({ reclamo: r, circuitoInicial, permisos, equipo, alCerrar }: {
  reclamo: Reclamo | null; circuitoInicial: number; permisos: Permisos; equipo: Map<string, string>; alCerrar: () => void
}) {
  const circuitos = permisos.circuitos
  const [fecha, setFecha] = useState(r?.fecha ?? hoyLocal())
  const [tema, setTema] = useState<string>(r?.tema ?? 'Calles y cunetas')
  const [barrio, setBarrio] = useState(r?.barrio ?? '')
  const [circuito, setCircuito] = useState(r?.circuito ?? (circuitos.includes(circuitoInicial) ? circuitoInicial : circuitos[0]))
  const [descripcion, setDescripcion] = useState(r?.descripcion ?? '')
  const [quien, setQuien] = useState(r?.planteado_por ?? '')
  const [consiente, setConsiente] = useState(!!r?.planteado_consentimiento_fecha)
  const [estado, setEstado] = useState<EstadoReclamo>(r?.estado ?? 'Relevado')
  const [responsable, setResponsable] = useState({ id: r?.responsable ?? null, nombre: r?.responsable_nombre ?? '' })
  const [respuesta, setRespuesta] = useState(r?.respuesta ?? '')
  const [resolucion, setResolucion] = useState(r?.fecha_resolucion ?? '')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)

  function cambiarEstado(e: EstadoReclamo) {
    setEstado(e)
    if (e === 'Resuelto' && !resolucion) setResolucion(hoyLocal())
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (quien.trim() && !consiente) {
      setError('Para anotar quién lo planteó, tiene que haber aceptado. Si no, dejalo en blanco.'); return
    }
    setOcupado(true); setError('')
    try {
      await guardarReclamo({
        fecha, tema: tema as Reclamo['tema'], barrio: barrio || null, circuito, descripcion: descripcion.trim(),
        planteado_por: quien.trim() || null,
        planteado_consentimiento_fecha: quien.trim() ? r?.planteado_consentimiento_fecha ?? hoyLocal() : null,
        estado, responsable: responsable.id, responsable_nombre: responsable.id ? null : responsable.nombre.trim() || null,
        respuesta: respuesta.trim() || null, fecha_resolucion: resolucion || null,
      }, r?.id ?? null)
      alCerrar()
    } catch (err) { setError(mensajeError(err)); setOcupado(false) }
  }

  async function borrar() {
    if (!r) return
    setOcupado(true)
    try { await borrarReclamo(r.id); alCerrar() } catch (err) { setError(mensajeError(err)); setOcupado(false) }
  }

  return (
    <Hoja titulo={r ? 'Editar reclamo' : 'Nuevo reclamo'} alCerrar={alCerrar} alEnviar={guardar}>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Fecha *"><Entrada type="date" required value={fecha} max={hoyLocal()} onChange={e => setFecha(e.target.value)} /></Campo>
        <Campo etiqueta="Tema">
          <Selector value={tema} onChange={e => setTema(e.target.value)}>{TEMAS.map(t => <option key={t}>{t}</option>)}</Selector>
        </Campo>
      </div>
      <CamposBarrioCircuito barrio={barrio} circuito={circuito} circuitos={circuitos} alCambiar={(b, c) => { setBarrio(b); setCircuito(c) }} />
      <Campo etiqueta="Qué se pide *"><AreaTexto valor={descripcion} alCambiar={setDescripcion} requerido /></Campo>
      <fieldset className="flex flex-col gap-2 rounded-lg border border-slate-200 p-3">
        <legend className="px-1 text-sm font-semibold">Quién lo planteó (opcional)</legend>
        <Entrada value={quien} onChange={e => setQuien(e.target.value)} maxLength={120} placeholder="Referente o vecino que aceptó" />
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={consiente} onChange={e => setConsiente(e.target.checked)} className="size-5" />
          Aceptó que anotemos su nombre
          {r?.planteado_consentimiento_fecha && ` (desde el ${fechaCorta(r.planteado_consentimiento_fecha)})`}
        </label>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Estado">
          <Selector value={estado} onChange={e => cambiarEstado(e.target.value as EstadoReclamo)}>
            {ESTADOS_RECLAMO.map(t => <option key={t}>{t}</option>)}
          </Selector>
        </Campo>
        <CampoResponsable id={responsable.id} nombre={responsable.nombre} equipo={equipo}
          alCambiar={(id, n) => setResponsable({ id, nombre: n })} />
      </div>
      <Campo etiqueta="Qué se respondió / hizo"><AreaTexto valor={respuesta} alCambiar={setRespuesta} filas={2} /></Campo>
      {(estado === 'Resuelto' || resolucion) && (
        <Campo etiqueta="Fecha de resolución">
          <Entrada type="date" value={resolucion} max={hoyLocal()} onChange={e => setResolucion(e.target.value)} />
        </Campo>
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
      <div className="flex flex-wrap gap-2">
        <Boton type="submit" disabled={ocupado} className="flex-1">{ocupado ? 'Guardando…' : 'Guardar'}</Boton>
        <Boton type="button" variante="secundario" onClick={alCerrar}>Cancelar</Boton>
        {r && permisos.borrar(r.circuito, r.creado_por) && <BotonBorrar alBorrar={() => void borrar()} deshabilitado={ocupado} />}
      </div>
    </Hoja>
  )
}
