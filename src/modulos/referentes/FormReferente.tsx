import { useState, type FormEvent } from 'react'
import { AreaTexto, BotonBorrar, CampoResponsable, CamposBarrioCircuito, Hoja } from '../../componentes/modulo'
import { Aviso, Boton, Campo, Entrada, Selector } from '../../componentes/ui'
import { fechaCorta, hoyLocal } from '../../dominio/fechas'
import type { Permisos } from '../../dominio/permisos'
import { COMPROMISOS, type Compromiso, type Referente } from '../../dominio/referentes'
import type { Contacto } from '../../lib/datos/tablas'
import { mensajeError } from '../../lib/errores'
import { borrarReferente, guardarReferente } from './datos'

export default function FormReferente({ referente: r, circuitoInicial, permisos, equipo, contacto, alCerrar }: {
  referente: Referente | null; circuitoInicial: number; permisos: Permisos; equipo: Map<string, string>
  contacto: Contacto | undefined; alCerrar: () => void
}) {
  const circuitos = permisos.circuitos.filter(c => permisos.editarReferentes(c))
  const [nombre, setNombre] = useState(r?.nombre ?? '')
  const [barrio, setBarrio] = useState(r?.barrio ?? '')
  const [circuito, setCircuito] = useState(r?.circuito ?? (circuitos.includes(circuitoInicial) ? circuitoInicial : circuitos[0]))
  const [manzanas, setManzanas] = useState(r?.manzanas ?? '')
  const [familias, setFamilias] = useState(r?.familias?.toString() ?? '')
  const [compromiso, setCompromiso] = useState<Compromiso | ''>(r?.compromiso ?? 'Medio')
  const [responsable, setResponsable] = useState({ id: r?.responsable ?? null, nombre: r?.responsable_nombre ?? '' })
  const [ultimo, setUltimo] = useState(r?.ultimo_contacto ?? '')
  const [notas, setNotas] = useState(r?.notas ?? '')
  const [consiente, setConsiente] = useState(!!r?.consentimiento_fecha)
  const [telefono, setTelefono] = useState(contacto?.telefono ?? '')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!consiente) { setError('Solo se registra a quien aceptó estar en el sistema. Confirmá su consentimiento.'); return }
    setOcupado(true); setError('')
    const consentimiento = r?.consentimiento_fecha ?? hoyLocal()
    try {
      await guardarReferente({
        nombre: nombre.trim(), barrio: barrio || null, circuito, manzanas: manzanas.trim() || null,
        familias: familias === '' ? null : Math.max(0, Math.round(Number(familias))),
        compromiso: compromiso || null, consentimiento_fecha: consentimiento,
        responsable: responsable.id, responsable_nombre: responsable.id ? null : responsable.nombre.trim() || null,
        ultimo_contacto: ultimo || null, notas: notas.trim() || null,
      }, r?.id ?? null, permisos.telefonos
        ? (telefono.trim() ? { telefono: telefono.trim(), consentimiento_fecha: contacto?.consentimiento_fecha ?? consentimiento } : null)
        : undefined)
      alCerrar()
    } catch (err) { setError(mensajeError(err)); setOcupado(false) }
  }

  async function borrar() {
    if (!r) return
    setOcupado(true)
    try { await borrarReferente(r.id); alCerrar() } catch (err) { setError(mensajeError(err)); setOcupado(false) }
  }

  return (
    <Hoja titulo={r ? 'Editar referente' : 'Nuevo referente'} alCerrar={alCerrar} alEnviar={guardar}>
      <Campo etiqueta="Nombre y apellido *">
        <Entrada required value={nombre} onChange={e => setNombre(e.target.value)} maxLength={120} autoFocus={!r} />
      </Campo>
      <CamposBarrioCircuito barrio={barrio} circuito={circuito} circuitos={circuitos}
        alCambiar={(b, c) => { setBarrio(b); setCircuito(c) }} />
      <Campo etiqueta="Manzanas o calles que cubre">
        <Entrada value={manzanas} onChange={e => setManzanas(e.target.value)} maxLength={200} />
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Familias que contacta">
          <Entrada type="number" min={0} inputMode="numeric" value={familias} onChange={e => setFamilias(e.target.value)} />
        </Campo>
        <Campo etiqueta="Compromiso">
          <Selector value={compromiso} onChange={e => setCompromiso(e.target.value as Compromiso)}>
            {COMPROMISOS.map(c => <option key={c}>{c}</option>)}
          </Selector>
        </Campo>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <CampoResponsable id={responsable.id} nombre={responsable.nombre} equipo={equipo}
          etiqueta="Responsable del equipo" alCambiar={(id, n) => setResponsable({ id, nombre: n })} />
        <Campo etiqueta="Último contacto">
          <Entrada type="date" value={ultimo} max={hoyLocal()} onChange={e => setUltimo(e.target.value)} />
        </Campo>
      </div>
      <Campo etiqueta="Notas"><AreaTexto valor={notas} alCambiar={setNotas} /></Campo>
      <label className="flex min-h-11 items-start gap-2 rounded-lg border border-slate-200 p-3 text-sm">
        <input type="checkbox" checked={consiente} onChange={e => setConsiente(e.target.checked)} className="mt-0.5 size-5" />
        <span>
          Aceptó estar en el sistema de la campaña (Ley 25.326)
          {r?.consentimiento_fecha && <span className="text-slate-500"> · desde el {fechaCorta(r.consentimiento_fecha)}</span>}
        </span>
      </label>
      {permisos.telefonos && (
        <Campo etiqueta="Teléfono (solo lo ve el coordinador general)" ayuda="Se guarda con el mismo consentimiento.">
          <Entrada type="tel" inputMode="tel" value={telefono} onChange={e => setTelefono(e.target.value)} maxLength={40} />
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
