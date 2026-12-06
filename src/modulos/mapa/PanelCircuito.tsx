import { BARRIOS, COLOR_CIRCUITO, etiquetasEnPlano } from '../../dominio/plano'
import { TIPOS, type Punto } from '../../dominio/puntos'

/** Ficha del circuito elegido: sus barrios y cuántos puntos de cada tipo hay en cada uno. */
export default function PanelCircuito({ circuito, puntos, barrio, alElegirBarrio, alCerrar }: {
  circuito: number; puntos: Punto[]; barrio: string; alElegirBarrio: (b: string) => void; alCerrar: () => void
}) {
  const barrios = BARRIOS.filter(b => b.circuito === circuito)
  const sinBarrio = puntos.filter(p => !p.barrio).length
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-extrabold">
          <span className="inline-block size-4 rounded" style={{ background: COLOR_CIRCUITO.get(circuito) }} />
          Circuito {circuito}
        </h2>
        <button type="button" onClick={alCerrar} className="min-h-11 px-2 text-sm font-semibold underline">Ver todos</button>
      </div>
      <p className="mb-2 text-sm text-slate-600">
        {barrios.length} barrios · {puntos.length} puntos{sinBarrio ? ` (${sinBarrio} sin barrio)` : ''}
      </p>
      <ul className="divide-y divide-slate-100">
        {barrios.map(b => {
          const ps = puntos.filter(p => p.barrio === b.numero)
          const conteo = TIPOS.map(t => [t, ps.filter(p => p.tipo === t.k).length] as const).filter(([, n]) => n)
          return (
            <li key={b.numero}>
              <button type="button" onClick={() => alElegirBarrio(b.numero)} aria-pressed={barrio === b.numero}
                className={'flex min-h-11 w-full items-center justify-between gap-2 px-1 text-left text-sm ' +
                  (barrio === b.numero ? 'bg-slate-900 text-white' : '')}>
                <span>
                  {b.numero} {b.nombre}
                  {!etiquetasEnPlano(b).length && <small className="opacity-60"> (sin ubicar en el plano)</small>}
                </span>
                <span className="flex shrink-0 items-center gap-1 text-xs">
                  {conteo.length ? conteo.map(([t, n]) => (
                    <span key={t.k} className="flex items-center gap-0.5" title={t.nombre}>
                      <i className="inline-block size-2.5 rounded-full" style={{ background: t.color }} />{n}
                    </span>
                  )) : <span className="opacity-60">sin datos</span>}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
