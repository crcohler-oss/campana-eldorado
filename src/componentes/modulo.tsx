// Piezas comunes de los módulos de lista (Referentes, Agenda, Reclamos): indicadores, filtros, etiquetas,
// hoja de formulario, campos de barrio y responsable.
import { useEffect, useState, type ReactNode } from 'react'
import { BARRIOS, BARRIO_POR_NUMERO, textoBarrio } from '../dominio/plano'
import { Boton, Campo, Entrada, Selector } from './ui'

export function Indicadores({ items }: { items: { valor: ReactNode; texto: string; alerta?: boolean }[] }) {
  return (
    <dl className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {items.map(i => (
        <div key={i.texto} className={'rounded-xl border p-3 ' + (i.alerta ? 'border-red-200 bg-red-50' : 'border-slate-200 bg-white')}>
          <dd className={'text-2xl font-extrabold ' + (i.alerta ? 'text-red-700' : '')}>{i.valor}</dd>
          <dt className="text-xs text-slate-600">{i.texto}</dt>
        </div>
      ))}
    </dl>
  )
}

export type ColorEtiqueta = 'rojo' | 'ambar' | 'verde' | 'gris'
const COLORES: Record<ColorEtiqueta, string> = {
  rojo: 'bg-red-100 text-red-800', ambar: 'bg-amber-100 text-amber-900', verde: 'bg-green-100 text-green-800',
  gris: 'bg-slate-100 text-slate-700',
}
export const Etiqueta = ({ color = 'gris', children }: { color?: ColorEtiqueta; children: ReactNode }) =>
  <span className={'inline-block rounded-full px-2 py-0.5 text-xs font-semibold ' + COLORES[color]}>{children}</span>

export function BarraFiltros({ circuito, setCircuito, circuitos, filtros, filtro, setFiltro, busqueda, setBusqueda }: {
  circuito: number; setCircuito: (c: number) => void; circuitos: number[]
  filtros: readonly string[]; filtro: number; setFiltro: (f: number) => void
  busqueda: string; setBusqueda: (q: string) => void
}) {
  return (
    <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-[auto_auto_1fr]">
      <Selector value={circuito} onChange={e => setCircuito(Number(e.target.value))} aria-label="Circuito">
        <option value={0}>{circuitos.length < 14 ? 'Mis circuitos' : 'Todos los circuitos'}</option>
        {circuitos.map(c => <option key={c} value={c}>Circuito {c}</option>)}
      </Selector>
      <Selector value={filtro} onChange={e => setFiltro(Number(e.target.value))} aria-label="Filtro">
        {filtros.map((f, i) => <option key={f} value={i}>{f}</option>)}
      </Selector>
      <Entrada type="search" placeholder="Buscar" value={busqueda} onChange={e => setBusqueda(e.target.value)}
        aria-label="Buscar" className="col-span-2 sm:col-span-1" />
    </div>
  )
}

/** Formulario como hoja que sube desde abajo en el celular (centrado en pantallas grandes). Esc cierra. */
export function Hoja({ titulo, alCerrar, alEnviar, children }: {
  titulo: string; alCerrar: () => void; alEnviar: (e: React.FormEvent) => void; children: ReactNode
}) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') alCerrar() }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [alCerrar])
  return (
    <div className="fixed inset-0 z-[1000] flex items-end justify-center bg-black/40 md:items-center" role="dialog"
      aria-modal="true" aria-labelledby="titulo-hoja" onClick={e => { if (e.target === e.currentTarget) alCerrar() }}>
      <form onSubmit={alEnviar} noValidate={false}
        className="flex max-h-[92vh] w-full max-w-lg flex-col gap-3 overflow-y-auto rounded-t-2xl bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:rounded-2xl">
        <h2 id="titulo-hoja" className="text-xl font-extrabold">{titulo}</h2>
        {children}
      </form>
    </div>
  )
}

export function AreaTexto({ valor, alCambiar, filas = 3, requerido }:
  { valor: string; alCambiar: (v: string) => void; filas?: number; requerido?: boolean }) {
  return <textarea value={valor} onChange={e => alCambiar(e.target.value)} rows={filas} maxLength={1500} required={requerido}
    className="rounded-lg border border-slate-300 p-3 text-base font-normal" />
}

/** Barrio (agrupado por circuito) y circuito. Elegir un barrio fija su circuito. */
export function CamposBarrioCircuito({ barrio, circuito, circuitos, alCambiar, ayuda }: {
  barrio: string; circuito: number; circuitos: number[]; ayuda?: string
  alCambiar: (barrio: string, circuito: number) => void
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_5rem] gap-3">
      <Campo etiqueta="Barrio" ayuda={ayuda}>
        <Selector value={barrio} className="w-full min-w-0"
          onChange={e => alCambiar(e.target.value, BARRIO_POR_NUMERO.get(e.target.value)?.circuito ?? circuito)}>
          <option value="">— sin barrio —</option>
          {circuitos.map(c => (
            <optgroup key={c} label={`Circuito ${c}`}>
              {BARRIOS.filter(b => b.circuito === c).map(b =>
                <option key={b.numero} value={b.numero}>{textoBarrio(b.numero)}</option>)}
            </optgroup>
          ))}
        </Selector>
      </Campo>
      <Campo etiqueta="Circuito">
        <Selector value={circuito} disabled={!!barrio} className="w-full"
          onChange={e => alCambiar(barrio, Number(e.target.value))}>
          {circuitos.map(c => <option key={c} value={c}>{c}</option>)}
        </Selector>
      </Campo>
    </div>
  )
}

/** Responsable: alguien del equipo con cuenta, u otra persona escrita a mano. */
export function CampoResponsable({ id, nombre, equipo, alCambiar, etiqueta = 'Responsable' }: {
  id: string | null; nombre: string; equipo: Map<string, string>; etiqueta?: string
  alCambiar: (id: string | null, nombre: string) => void
}) {
  const [otro, setOtro] = useState(!id && !!nombre)
  return (
    <Campo etiqueta={etiqueta}>
      <Selector value={otro ? '__otro' : id ?? ''} onChange={e => {
        const v = e.target.value
        if (v === '__otro') { setOtro(true); alCambiar(null, nombre) }
        else { setOtro(false); alCambiar(v || null, '') }
      }}>
        <option value="">— sin asignar —</option>
        {[...equipo].sort((a, b) => a[1].localeCompare(b[1])).map(([i, n]) => <option key={i} value={i}>{n}</option>)}
        <option value="__otro">Otra persona (escribir)</option>
      </Selector>
      {otro && <Entrada value={nombre} onChange={e => alCambiar(null, e.target.value)} placeholder="Nombre" maxLength={80} />}
    </Campo>
  )
}

/** Borrar con doble toque (como en el prototipo). */
export function BotonBorrar({ alBorrar, deshabilitado }: { alBorrar: () => void; deshabilitado?: boolean }) {
  const [confirmar, setConfirmar] = useState(false)
  useEffect(() => {
    if (!confirmar) return
    const t = setTimeout(() => setConfirmar(false), 3000)
    return () => clearTimeout(t)
  }, [confirmar])
  return (
    <Boton type="button" variante="peligro" disabled={deshabilitado}
      onClick={() => { if (confirmar) alBorrar(); else setConfirmar(true) }}>
      {confirmar ? '¿Seguro? Tocá otra vez' : 'Borrar'}
    </Boton>
  )
}

/** Barra apoyo / indecisos / no. */
export function BarraTermometro({ apoyan, indecisos, no }: { apoyan: number; indecisos: number; no: number }) {
  const t = apoyan + indecisos + no
  if (!t) return <span className="text-xs text-slate-400">sin datos</span>
  return (
    <span className="flex flex-col gap-0.5">
      <span className="flex h-2.5 min-w-24 overflow-hidden rounded bg-slate-100" title={`${apoyan} apoyan · ${indecisos} indecisos · ${no} no`}>
        <i className="bg-green-600" style={{ width: `${(apoyan / t) * 100}%` }} />
        <i className="bg-amber-500" style={{ width: `${(indecisos / t) * 100}%` }} />
        <i className="bg-red-600" style={{ width: `${(no / t) * 100}%` }} />
      </span>
      <span className="text-xs text-slate-600">
        {Math.round((apoyan / t) * 100)}% apoyo · {Math.round((indecisos / t) * 100)}% indecisos · {t} respuestas
      </span>
    </span>
  )
}
