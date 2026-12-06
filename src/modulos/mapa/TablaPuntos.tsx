import { useState } from 'react'
import { Boton, Entrada } from '../../componentes/ui'
import { textoBarrio } from '../../dominio/plano'
import { TIPO, aCsv, type Punto } from '../../dominio/puntos'
import type { ContactoPunto } from '../../lib/datos/puntos'

interface Props {
  puntos: Punto[]                 // ya filtrados por capa, circuito y búsqueda
  busqueda: string
  alBuscar: (q: string) => void
  nombres: Map<string, string>
  contactos: Map<string, ContactoPunto> | null   // solo coordinador general
  alElegir: (p: Punto) => void
}

export default function TablaPuntos({ puntos, busqueda, alBuscar, nombres, contactos, alElegir }: Props) {
  const [aviso, setAviso] = useState('')

  function csv() {
    const enc = ['tipo', 'nombre', 'barrio', 'circuito', 'intensidad', 'votantes', ...(contactos ? ['telefono'] : []),
      'notas', 'cargado_por', 'fecha', 'x', 'y']
    return aCsv(enc, puntos.map(p => [
      TIPO[p.tipo].nombre, p.nombre, textoBarrio(p.barrio), p.circuito, p.intensidad, p.votantes,
      ...(contactos ? [contactos.get(p.id)?.telefono] : []),
      p.notas, p.creado_por ? nombres.get(p.creado_por) : '', new Date(p.creado_en).toLocaleString('es-AR'),
      p.fx.toFixed(4), p.fy.toFixed(4),
    ]))
  }

  function descargar() {
    const url = URL.createObjectURL(new Blob([csv()], { type: 'text/csv;charset=utf-8' }))
    const a = Object.assign(document.createElement('a'), {
      href: url, download: `puntos-${new Date().toLocaleDateString('sv-SE')}.csv`,
    })
    a.click()
    URL.revokeObjectURL(url)
  }

  async function copiar() {
    try { await navigator.clipboard.writeText(csv().slice(1)); setAviso('¡Copiado!') } catch { setAviso('No se pudo copiar') }
    setTimeout(() => setAviso(''), 2000)
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-lg font-extrabold">Puntos ({puntos.length})</h2>
        <Boton variante="secundario" onClick={descargar} disabled={!puntos.length}>Descargar CSV</Boton>
        <Boton variante="secundario" onClick={() => void copiar()} disabled={!puntos.length}>{aviso || 'Copiar CSV'}</Boton>
      </div>
      <Entrada type="search" placeholder="Buscar por nombre, barrio, notas, tipo o quién cargó" value={busqueda}
        onChange={e => alBuscar(e.target.value)} className="mb-3 w-full" aria-label="Buscar puntos" />
      {puntos.length === 0 ? (
        <p className="text-sm text-slate-500">No hay puntos con estos filtros. Tocá el plano para cargar uno.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {puntos.map(p => (
            <li key={p.id}>
              <button type="button" onClick={() => alElegir(p)} className="flex min-h-11 w-full items-start gap-2 py-2 text-left">
                <i className="mt-1.5 inline-block size-3 shrink-0 rounded-full" style={{ background: TIPO[p.tipo].color }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{p.nombre || TIPO[p.tipo].nombre}</span>
                  <span className="block truncate text-xs text-slate-500">
                    {TIPO[p.tipo].nombre} · {textoBarrio(p.barrio) || 'sin barrio'} · Circ. {p.circuito} · Int. {p.intensidad}
                    {p.votantes != null && ` · ${p.votantes} votantes`}
                    {contactos?.get(p.id) && ` · ${contactos.get(p.id)!.telefono}`}
                  </span>
                  {p.notas && <span className="block truncate text-xs text-slate-600">{p.notas}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
