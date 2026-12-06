import { useState, type FormEvent } from 'react'
import { Aviso, Boton, Campo, Entrada, Selector } from '../../componentes/ui'
import { BARRIOS, BARRIO_POR_NUMERO, textoBarrio } from '../../dominio/plano'
import { TIPOS, type Punto, type TipoPunto } from '../../dominio/puntos'
import { borrarPunto, guardarPunto, type ContactoPunto } from '../../lib/datos/puntos'
import { mensajeError } from '../../lib/errores'

export interface Borrador {
  punto: Punto | null          // null = nuevo
  fx: number
  fy: number
  circuito: number
  barrio: string | null
}

interface Props {
  borrador: Borrador
  circuitosPermitidos: number[]
  verTelefonos: boolean
  contacto: ContactoPunto | undefined
  puedeBorrar: boolean
  nombreAutor: string | undefined
  alCerrar: () => void
}

const hoy = () => new Date().toLocaleDateString('sv-SE') // AAAA-MM-DD en hora local

/** Alta y edición de un punto, como hoja que sube desde abajo en el celular. */
export default function FormPunto({
  borrador, circuitosPermitidos, verTelefonos, contacto, puedeBorrar, nombreAutor, alCerrar,
}: Props) {
  const p = borrador.punto
  const [tipo, setTipo] = useState<TipoPunto>(p?.tipo ?? 'ref')
  const [nombre, setNombre] = useState(p?.nombre ?? '')
  const [barrio, setBarrio] = useState(p ? p.barrio ?? '' : borrador.barrio ?? '')
  const [circuito, setCircuito] = useState(p?.circuito ?? borrador.circuito)
  const [intensidad, setIntensidad] = useState(p?.intensidad ?? 3)
  const [votantes, setVotantes] = useState(p?.votantes?.toString() ?? '')
  const [notas, setNotas] = useState(p?.notas ?? '')
  const [telefono, setTelefono] = useState(contacto?.telefono ?? '')
  const [consiente, setConsiente] = useState(!!contacto)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [confirmarBorrado, setConfirmarBorrado] = useState(false)

  const barrios = BARRIOS.filter(b => circuitosPermitidos.includes(b.circuito))

  function elegirBarrio(numero: string) {
    setBarrio(numero)
    const b = BARRIO_POR_NUMERO.get(numero)
    if (b) setCircuito(b.circuito)
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (verTelefonos && telefono.trim() && !consiente) {
      setError('Para guardar el teléfono, la persona tiene que haber dado su consentimiento.'); return
    }
    setGuardando(true); setError('')
    try {
      await guardarPunto({
        tipo, circuito, intensidad, fx: borrador.fx, fy: borrador.fy,
        nombre: nombre.trim() || null,
        barrio: barrio || null,
        votantes: votantes === '' ? null : Math.max(0, Math.round(Number(votantes))),
        notas: notas.trim() || null,
      }, p?.id ?? null, verTelefonos
        ? (telefono.trim() ? { telefono: telefono.trim(), consentimiento_fecha: contacto?.consentimiento_fecha ?? hoy() } : null)
        : undefined)
      alCerrar()
    } catch (err) {
      setError(mensajeError(err)); setGuardando(false)
    }
  }

  async function borrar() {
    if (!p) return
    if (!confirmarBorrado) { setConfirmarBorrado(true); setTimeout(() => setConfirmarBorrado(false), 3000); return }
    setGuardando(true)
    try { await borrarPunto(p.id); alCerrar() } catch (err) { setError(mensajeError(err)); setGuardando(false) }
  }

  return (
    <div className="fixed inset-0 z-[1000] flex items-end justify-center bg-black/40 md:items-center" role="dialog"
      aria-modal="true" aria-labelledby="titulo-punto" onClick={e => { if (e.target === e.currentTarget) alCerrar() }}>
      <form onSubmit={guardar}
        className="flex max-h-[90vh] w-full max-w-lg flex-col gap-3 overflow-y-auto rounded-t-2xl bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:rounded-2xl">
        <h2 id="titulo-punto" className="text-xl font-extrabold">{p ? 'Editar punto' : 'Nuevo punto'}</h2>
        <Campo etiqueta="Tipo">
          <Selector value={tipo} onChange={e => setTipo(e.target.value as TipoPunto)}>
            {TIPOS.map(t => <option key={t.k} value={t.k}>{t.nombre}</option>)}
          </Selector>
        </Campo>
        <Campo etiqueta="Nombre o descripción corta">
          <Entrada value={nombre} onChange={e => setNombre(e.target.value)} autoFocus={!p} />
        </Campo>
        <div className="grid grid-cols-[minmax(0,1fr)_5rem] gap-3">
          <Campo etiqueta="Barrio" ayuda="Sugerido por la ubicación; cambialo si no es.">
            <Selector value={barrio} onChange={e => elegirBarrio(e.target.value)} className="w-full min-w-0">
              <option value="">— sin barrio —</option>
              {circuitosPermitidos.map(c => (
                <optgroup key={c} label={`Circuito ${c}`}>
                  {barrios.filter(b => b.circuito === c).map(b =>
                    <option key={b.numero} value={b.numero}>{textoBarrio(b.numero)}</option>)}
                </optgroup>
              ))}
            </Selector>
          </Campo>
          <Campo etiqueta="Circuito">
            <Selector value={circuito} disabled={!!barrio} onChange={e => setCircuito(Number(e.target.value))} className="w-full">
              {circuitosPermitidos.map(c => <option key={c} value={c}>{c}</option>)}
            </Selector>
          </Campo>
        </div>
        <Campo etiqueta={`Intensidad: ${intensidad} de 5`}>
          <input type="range" min={1} max={5} step={1} value={intensidad} className="min-h-11"
            onChange={e => setIntensidad(Number(e.target.value))} />
        </Campo>
        <Campo etiqueta="Votantes aprox. (opcional)" ayuda="Solo una cantidad, nunca datos de personas.">
          <Entrada type="number" min={0} inputMode="numeric" value={votantes} onChange={e => setVotantes(e.target.value)} />
        </Campo>
        <Campo etiqueta="Notas">
          <textarea value={notas} onChange={e => setNotas(e.target.value)} rows={3}
            className="rounded-lg border border-slate-300 p-3 text-base font-normal" />
        </Campo>
        {verTelefonos && (
          <fieldset className="flex flex-col gap-2 rounded-lg border border-slate-200 p-3">
            <legend className="px-1 text-sm font-semibold">Teléfono (solo lo ve el coordinador general)</legend>
            <Entrada type="tel" inputMode="tel" value={telefono} onChange={e => setTelefono(e.target.value)} />
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" checked={consiente} onChange={e => setConsiente(e.target.checked)} className="size-5" />
              La persona aceptó que guardemos su teléfono
              {contacto && ` (desde ${new Date(contacto.consentimiento_fecha + 'T12:00').toLocaleDateString('es-AR')})`}
            </label>
          </fieldset>
        )}
        {p && (
          <p className="text-xs text-slate-500">
            Cargó {nombreAutor ?? 'alguien del equipo'} el {new Date(p.creado_en).toLocaleString('es-AR')}
            {p.actualizado_en && ` · modificado el ${new Date(p.actualizado_en).toLocaleString('es-AR')}`}
          </p>
        )}
        {error && <Aviso tipo="error">{error}</Aviso>}
        <div className="flex flex-wrap gap-2">
          <Boton type="submit" disabled={guardando} className="flex-1">{guardando ? 'Guardando…' : 'Guardar'}</Boton>
          <Boton type="button" variante="secundario" onClick={alCerrar}>Cancelar</Boton>
          {p && puedeBorrar && (
            <Boton type="button" variante="peligro" disabled={guardando} onClick={() => void borrar()}>
              {confirmarBorrado ? '¿Seguro? Tocá otra vez' : 'Borrar'}
            </Boton>
          )}
        </div>
      </form>
    </div>
  )
}
