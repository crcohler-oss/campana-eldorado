import { COLOR_CIRCUITO } from '../../dominio/plano'
import type { FilaSemaforo } from '../../dominio/puntos'

const COLOR = { rojo: 'text-red-700', ambar: 'text-amber-600', verde: 'text-green-700', sin_datos: 'text-slate-400' }

/** Presión (rojo) contra cobertura (verde) por circuito. Tocar un circuito lo selecciona. */
export default function Semaforo({ filas, alElegir }: { filas: FilaSemaforo[]; alElegir: (c: number) => void }) {
  const max = Math.max(1, ...filas.map(f => f.presion + f.cobertura))
  return (
    <div>
      <ul className="grid gap-1">
        {filas.map(f => (
          <li key={f.circuito}>
            <button type="button" onClick={() => alElegir(f.circuito)}
              className="grid w-full grid-cols-[2rem_1fr_3rem] items-center gap-2 text-sm"
              title={`Presión ${f.presion} · Cobertura ${f.cobertura}`}>
              <span className="rounded px-1 py-0.5 text-center font-extrabold text-slate-900"
                style={{ background: COLOR_CIRCUITO.get(f.circuito) }}>{f.circuito}</span>
              <span className="flex h-3 overflow-hidden rounded bg-slate-100" aria-hidden="true">
                <i className="bg-green-600" style={{ width: `${(f.cobertura / max) * 100}%` }} />
                <i className="bg-red-600" style={{ width: `${(f.presion / max) * 100}%` }} />
              </span>
              <span className={`text-right font-semibold ${COLOR[f.color]}`}>
                {f.color === 'sin_datos' ? '—' : (f.prioridad > 0 ? '+' : '') + f.prioridad}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-slate-500">
        Verde: cobertura (referentes, aliados, eventos, zonas fuertes). Rojo: presión (votantes, zonas flojas,
        reclamos). "—": circuito sin relevar.
      </p>
    </div>
  )
}
