import { useMemo } from 'react'
import { Link } from 'react-router'
import { BarraTermometro, Indicadores } from '../../componentes/modulo'
import { Aviso, Titulo } from '../../componentes/ui'
import { fechaCorta, hoyLocal, lunesDe } from '../../dominio/fechas'
import { permisos as calcularPermisos } from '../../dominio/permisos'
import { COLOR_CIRCUITO } from '../../dominio/plano'
import { PESOS_POR_DEFECTO, filasTablero, indicadoresTablero } from '../../dominio/tablero'
import { useConfig } from '../../lib/datos/config'
import { useResumen } from '../../lib/datos/resumen'
import { usePerfil } from '../../lib/sesion'

/** Tablero semanal: lo ven todos los roles, porque son solo números agregados (resumen_circuitos()). */
export default function PaginaTablero() {
  const perfil = usePerfil()
  const permisos = calcularPermisos(perfil)
  const resumen = useResumen()
  const config = useConfig()
  const pesos = config.datos?.pesos ?? PESOS_POR_DEFECTO
  const datos = useMemo(() => resumen.datos ?? [], [resumen.datos])
  const filas = useMemo(() => filasTablero(datos, pesos), [datos, pesos])
  const ind = indicadoresTablero(datos)
  const top = filas.filter(f => f.destacado).map(f => f.circuito)

  return (
    <>
      <Titulo bajada={`Semana del ${fechaCorta(lunesDe(hoyLocal()))}. Se actualiza con lo que carga el equipo.`}>
        Tablero semanal
      </Titulo>
      {(resumen.error || config.error) && <div className="mb-3"><Aviso tipo="error">{resumen.error || config.error}</Aviso></div>}
      <Indicadores items={[
        { valor: `${ind.hechasSemana} / ${ind.semana}`, texto: 'actividades hechas / planificadas' },
        { valor: ind.puertasSemana, texto: 'puertas tocadas esta semana' },
        { valor: `${ind.referentesActivos} / ${ind.referentesTotal}`, texto: 'referentes activos' },
        { valor: ind.referentesParaLlamar, texto: 'referentes para llamar', alerta: ind.referentesParaLlamar > 0 },
        { valor: ind.reclamosAbiertos, texto: 'reclamos abiertos' },
        { valor: ind.reclamosAbiertos30, texto: 'reclamos abiertos +30 días', alerta: ind.reclamosAbiertos30 > 0 },
        { valor: ind.resueltosMes, texto: 'resueltos este mes' },
      ]} />

      {datos.length > 0 && (
        <h2 className="mb-1 text-lg font-extrabold">Prioridad de la semana: circuitos {top.join(', ')}</h2>
      )}
      <p className="mb-3 text-sm text-slate-600">
        Suben: zonas flojas y votantes del mapa, reclamos abiertos, referentes sin contacto, circuitos sin referentes y
        circuitos con muchos indecisos o rechazo en los timbreos del último mes. Bajan: actividades hechas esta semana.
        {permisos.ajustes && <> <Link to="/ajustes" className="font-semibold underline">Cambiar los pesos</Link>.</>}
      </p>

      <ol className="flex flex-col gap-2">
        {filas.map((f, i) => (
          <li key={f.circuito}
            className={'rounded-xl border bg-white p-3 ' + (f.destacado ? 'border-red-300 ring-1 ring-red-200' : 'border-slate-200')}>
            <div className="flex items-center gap-2">
              <span className="w-5 text-right text-sm text-slate-400">{i + 1}</span>
              <span className="inline-block size-4 rounded" style={{ background: COLOR_CIRCUITO.get(f.circuito) }} />
              <b className="text-lg">Circuito {f.circuito}</b>
              {f.destacado && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-800">Prioridad</span>}
              <span className="ml-auto text-sm font-semibold text-slate-700" title="Puntaje de prioridad">{f.prioridad}</span>
            </div>
            <p className="mt-1 text-sm text-slate-600">{f.motivos.join(' · ') || 'sin alertas'}</p>
            <dl className="mt-2 grid grid-cols-3 gap-x-3 gap-y-1 text-xs sm:grid-cols-6">
              <Dato t="Ref. activos" v={`${f.datos.referentes_activos} / ${f.datos.referentes_total}`} />
              <Dato t="Familias" v={f.datos.familias} />
              <Dato t="Actividades" v={`${f.datos.actividades_hechas_semana} / ${f.datos.actividades_semana}`} />
              <Dato t="Puertas" v={f.datos.puertas_semana} />
              <Dato t="Reclamos" v={f.datos.reclamos_abiertos} />
              <Dato t="Zonas flojas" v={f.zonasFlojas} />
            </dl>
            <div className="mt-2 flex flex-wrap items-end justify-between gap-2">
              <div>
                <span className="block text-xs font-semibold text-slate-500">Termómetro (30 días)</span>
                <BarraTermometro apoyan={f.termometro.apoyan} indecisos={f.termometro.indecisos} no={f.termometro.no} />
              </div>
              {permisos.verModulos && (
                <Link to={`/mapa?c=${f.circuito}`} className="flex min-h-11 items-center text-sm font-semibold underline">
                  Ver en mapa
                </Link>
              )}
            </div>
          </li>
        ))}
      </ol>
    </>
  )
}

function Dato({ t, v }: { t: string; v: string | number }) {
  return <div><dt className="text-slate-500">{t}</dt><dd className="font-semibold text-slate-900">{v}</dd></div>
}
