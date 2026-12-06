import { useState, type FormEvent } from 'react'
import { AreaTexto, BotonBorrar, CampoResponsable, CamposBarrioCircuito, Hoja } from '../../componentes/modulo'
import { Aviso, Boton, Campo, Entrada, Selector } from '../../componentes/ui'
import {
  ESTADOS_ACTIVIDAD, TIPOS_ACTIVIDAD, avisoTermometro, type Actividad, type EstadoActividad,
} from '../../dominio/agenda'
import { hoyLocal } from '../../dominio/fechas'
import type { Permisos } from '../../dominio/permisos'
import { mensajeError } from '../../lib/errores'
import { borrarActividad, guardarActividad } from './datos'

const num = (v: string) => (v === '' ? null : Math.max(0, Math.round(Number(v))))
const txt = (v: number | null | undefined) => v?.toString() ?? ''

/** `cargarResultado`: abre una planificada para marcarla como hecha y cargar puertas y termómetro. */
export default function FormActividad({ actividad: a, cargarResultado, circuitoInicial, permisos, equipo, yo, alCerrar }: {
  actividad: Actividad | null; cargarResultado?: boolean; circuitoInicial: number; permisos: Permisos
  equipo: Map<string, string>; yo: string; alCerrar: () => void
}) {
  const circuitos = permisos.circuitos
  const [fecha, setFecha] = useState(a?.fecha ?? hoyLocal())
  const [hora, setHora] = useState(a?.hora?.slice(0, 5) ?? '')
  const [tipo, setTipo] = useState<string>(a?.tipo ?? 'Timbreo')
  const [estado, setEstado] = useState<EstadoActividad>(cargarResultado ? 'Hecha' : a?.estado ?? 'Planificada')
  const [barrio, setBarrio] = useState(a?.barrio ?? '')
  const [circuito, setCircuito] = useState(a?.circuito ?? (circuitos.includes(circuitoInicial) ? circuitoInicial : circuitos[0]))
  const [responsable, setResponsable] = useState(a ? { id: a.responsable, nombre: a.responsable_nombre ?? '' } : { id: yo, nombre: '' })
  const [puertas, setPuertas] = useState(txt(a?.puertas))
  const [contactos, setContactos] = useState(txt(a?.contactos))
  const [apoyan, setApoyan] = useState(txt(a?.apoyan))
  const [indecisos, setIndecisos] = useState(txt(a?.indecisos))
  const [noApoyan, setNoApoyan] = useState(txt(a?.no_apoyan))
  const [pedidos, setPedidos] = useState(a?.pedidos ?? '')
  const [notas, setNotas] = useState(a?.notas ?? '')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const hecha = estado === 'Hecha'
  const aviso = hecha ? avisoTermometro({ contactos: num(contactos), apoyan: num(apoyan), indecisos: num(indecisos), no_apoyan: num(noApoyan) }) : ''

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setOcupado(true); setError('')
    try {
      await guardarActividad({
        fecha, hora: hora || null, tipo: tipo as Actividad['tipo'], estado, barrio: barrio || null, circuito,
        responsable: responsable.id, responsable_nombre: responsable.id ? null : responsable.nombre.trim() || null,
        // Resultados solo si está hecha: una planificada no tiene puertas ni termómetro.
        puertas: hecha ? num(puertas) : null, contactos: hecha ? num(contactos) : null,
        apoyan: hecha ? num(apoyan) : null, indecisos: hecha ? num(indecisos) : null, no_apoyan: hecha ? num(noApoyan) : null,
        pedidos: pedidos.trim() || null, notas: notas.trim() || null,
      }, a?.id ?? null)
      alCerrar()
    } catch (err) { setError(mensajeError(err)); setOcupado(false) }
  }

  async function borrar() {
    if (!a) return
    setOcupado(true)
    try { await borrarActividad(a.id); alCerrar() } catch (err) { setError(mensajeError(err)); setOcupado(false) }
  }

  return (
    <Hoja titulo={cargarResultado ? 'Cargar resultado' : a ? 'Editar actividad' : 'Nueva actividad'} alCerrar={alCerrar} alEnviar={guardar}>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Fecha *"><Entrada type="date" required value={fecha} onChange={e => setFecha(e.target.value)} /></Campo>
        <Campo etiqueta="Hora"><Entrada type="time" value={hora} onChange={e => setHora(e.target.value)} /></Campo>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Tipo">
          <Selector value={tipo} onChange={e => setTipo(e.target.value)}>{TIPOS_ACTIVIDAD.map(t => <option key={t}>{t}</option>)}</Selector>
        </Campo>
        <Campo etiqueta="Estado">
          <Selector value={estado} onChange={e => setEstado(e.target.value as EstadoActividad)}>
            {ESTADOS_ACTIVIDAD.map(t => <option key={t}>{t}</option>)}
          </Selector>
        </Campo>
      </div>
      <CamposBarrioCircuito barrio={barrio} circuito={circuito} circuitos={circuitos} alCambiar={(b, c) => { setBarrio(b); setCircuito(c) }} />
      <CampoResponsable id={responsable.id} nombre={responsable.nombre} equipo={equipo}
        alCambiar={(id, n) => setResponsable({ id, nombre: n })} />
      {hecha && (
        <fieldset className="flex flex-col gap-3 rounded-lg border border-slate-200 p-3">
          <legend className="px-1 text-sm font-semibold">Resultado</legend>
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Puertas tocadas"><Entrada type="number" min={0} inputMode="numeric" value={puertas} onChange={e => setPuertas(e.target.value)} /></Campo>
            <Campo etiqueta="Contactos logrados"><Entrada type="number" min={0} inputMode="numeric" value={contactos} onChange={e => setContactos(e.target.value)} /></Campo>
          </div>
          <p className="text-sm font-semibold">Termómetro: de los contactos, ¿cuántos…?</p>
          <div className="grid grid-cols-3 gap-2">
            <Campo etiqueta="Nos apoyan"><Entrada type="number" min={0} inputMode="numeric" value={apoyan} onChange={e => setApoyan(e.target.value)} /></Campo>
            <Campo etiqueta="Indecisos"><Entrada type="number" min={0} inputMode="numeric" value={indecisos} onChange={e => setIndecisos(e.target.value)} /></Campo>
            <Campo etiqueta="No nos apoyan"><Entrada type="number" min={0} inputMode="numeric" value={noApoyan} onChange={e => setNoApoyan(e.target.value)} /></Campo>
          </div>
          <p className="text-xs text-slate-500">Solo cantidades. Nunca se anota qué respondió cada vecino.</p>
          {aviso && <Aviso>{aviso}</Aviso>}
        </fieldset>
      )}
      <Campo etiqueta="Qué pidieron los vecinos"><AreaTexto valor={pedidos} alCambiar={setPedidos} filas={2} /></Campo>
      <Campo etiqueta="Notas"><AreaTexto valor={notas} alCambiar={setNotas} filas={2} /></Campo>
      {error && <Aviso tipo="error">{error}</Aviso>}
      <div className="flex flex-wrap gap-2">
        <Boton type="submit" disabled={ocupado} className="flex-1">{ocupado ? 'Guardando…' : 'Guardar'}</Boton>
        <Boton type="button" variante="secundario" onClick={alCerrar}>Cancelar</Boton>
        {a && permisos.borrar(a.circuito, a.creado_por) && <BotonBorrar alBorrar={() => void borrar()} deshabilitado={ocupado} />}
      </div>
    </Hoja>
  )
}
