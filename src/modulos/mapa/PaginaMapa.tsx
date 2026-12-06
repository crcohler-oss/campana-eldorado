import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Aviso, Selector, Titulo } from '../../componentes/ui'
import { BARRIOS, BARRIO_POR_NUMERO, sugerirBarrio, textoBarrio } from '../../dominio/plano'
import {
  TIPO, TIPOS, coincide, contarPorTipo, ordenarPuntos, semaforo, type Punto, type TipoPunto,
} from '../../dominio/puntos'
import { CIRCUITOS, secciones } from '../../dominio/roles'
import { useNombresEquipo } from '../../lib/datos/equipo'
import { usePuntos } from '../../lib/datos/puntos'
import { useResumen } from '../../lib/datos/resumen'
import { usePerfil } from '../../lib/sesion'
import FormPunto, { type Borrador } from './FormPunto'
import PanelCircuito from './PanelCircuito'
import Plano from './Plano'
import Semaforo from './Semaforo'
import TablaPuntos from './TablaPuntos'

export default function PaginaMapa() {
  const perfil = usePerfil()
  const s = secciones(perfil.rol)
  const general = perfil.rol === 'coordinador_general'
  const misCircuitos = general ? CIRCUITOS : perfil.circuitos

  // Circuito y barrio elegidos van en la dirección (#/mapa?c=3&b=42) para poder enlazarlos desde el tablero.
  const [params, setParams] = useSearchParams()
  const circuito = Number(params.get('c')) || 0
  const barrio = params.get('b') ?? ''
  const elegir = (c: number, b = '') => {
    const p = new URLSearchParams()
    if (c) p.set('c', String(c))
    if (b) p.set('b', b)
    setParams(p, { replace: true })
  }
  const elegirBarrio = (numero: string) => {
    if (numero === barrio) { elegir(circuito); return }
    elegir(BARRIO_POR_NUMERO.get(numero)?.circuito ?? circuito, numero)
  }

  const [capas, setCapas] = useState<Set<TipoPunto>>(() => new Set(TIPOS.map(t => t.k)))
  const [marcadores, setMarcadores] = useState(true)
  const [numeros, setNumeros] = useState(false)
  const [busqueda, setBusqueda] = useState('')
  const [borrador, setBorrador] = useState<Borrador | null>(null)

  const { puntos, contactos, error } = usePuntos(general)
  const nombres = useNombresEquipo()
  const resumen = useResumen()

  const visibles = useMemo(
    () => puntos.filter(p => capas.has(p.tipo) && (!circuito || p.circuito === circuito)), [puntos, capas, circuito])
  const filtrados = useMemo(() => {
    const q = busqueda || (barrio ? textoBarrio(barrio) : '')
    return ordenarPuntos(visibles.filter(p => coincide(q, [
      TIPO[p.tipo].nombre, p.nombre, textoBarrio(p.barrio), p.notas,
      p.creado_por ? nombres.get(p.creado_por) : null, general ? contactos.get(p.id)?.telefono : null,
    ])))
  }, [visibles, busqueda, barrio, nombres, contactos, general])

  // Semáforo de los 14 circuitos con el resumen agregado de la base (así cada coordinador ve toda la ciudad);
  // si todavía no llegó, con los puntos visibles.
  const filasSemaforo = useMemo(() => CIRCUITOS.map(c => {
    const r = resumen.datos?.find(x => x.circuito === c)
    return semaforo(c, r ? r.puntos_por_tipo : contarPorTipo(puntos.filter(p => p.circuito === c)))
  }), [resumen.datos, puntos])
  const conteoTotal = useMemo(() => contarPorTipo(puntos), [puntos])

  const puedeEditar = (p: Punto) => s.carga && misCircuitos.includes(p.circuito)
  const puedeBorrar = (p: Punto) =>
    general || (perfil.rol === 'coordinador_circuito' && misCircuitos.includes(p.circuito)) || p.creado_por === perfil.id

  function tocarPlano(fx: number, fy: number) {
    const candidatos = BARRIOS.filter(b => misCircuitos.includes(b.circuito) && (!circuito || b.circuito === circuito))
    const sug = sugerirBarrio(fx, fy, candidatos)
    const enMio = circuito && misCircuitos.includes(circuito) ? circuito : misCircuitos[0]
    setBorrador({ punto: null, fx, fy, circuito: sug?.circuito ?? enMio, barrio: sug?.barrio ?? (barrio || null) })
  }

  function abrirPunto(p: Punto) {
    if (puedeEditar(p)) setBorrador({ punto: p, fx: p.fx, fy: p.fy, circuito: p.circuito, barrio: p.barrio })
  }

  function cambiarCapa(k: TipoPunto) {
    setCapas(prev => { const n = new Set(prev); if (n.has(k)) n.delete(k); else n.add(k); return n })
  }

  return (
    <>
      <Titulo bajada={s.carga ? 'Tocá el plano para cargar un punto. Tocá un barrio para centrarlo.' : undefined}>Mapa</Titulo>
      {error && <div className="mb-3"><Aviso tipo="error">{error}</Aviso></div>}

      <div className="-mx-4 mb-3 md:mx-0 md:overflow-hidden md:rounded-xl md:border md:border-slate-200">
        <Plano puntos={visibles} circuito={circuito} barrio={barrio} mostrarMarcadores={marcadores}
          mostrarNumeros={numeros} nombres={nombres} puedeEditar={puedeEditar}
          alTocarPlano={s.carga ? tocarPlano : undefined} alElegirBarrio={elegirBarrio} alEditar={abrirPunto} />
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Selector value={circuito} onChange={e => elegir(Number(e.target.value))} aria-label="Circuito">
          <option value={0}>Todos los circuitos</option>
          {CIRCUITOS.map(c => <option key={c} value={c}>Circuito {c}</option>)}
        </Selector>
        <Chip activo={marcadores} onClick={() => setMarcadores(v => !v)}>Marcadores</Chip>
        <Chip activo={numeros} onClick={() => setNumeros(v => !v)}>Números de circuito</Chip>
      </div>
      <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Capas">
        {TIPOS.map(t => (
          <Chip key={t.k} activo={capas.has(t.k)} onClick={() => cambiarCapa(t.k)}>
            <i className="inline-block size-2.5 rounded-full" style={{ background: t.color }} />
            {t.nombre}{conteoTotal[t.k] ? <b>{conteoTotal[t.k]!.n}</b> : null}
          </Chip>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {circuito ? (
          <PanelCircuito circuito={circuito} puntos={puntos.filter(p => p.circuito === circuito)} barrio={barrio}
            alElegirBarrio={elegirBarrio} alCerrar={() => elegir(0)} />
        ) : null}
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="mb-2 text-lg font-extrabold">Semáforo por circuito</h2>
          <Semaforo filas={filasSemaforo} alElegir={c => elegir(c)} />
        </section>
        <div className="md:col-span-2">
          <TablaPuntos puntos={filtrados} busqueda={busqueda} alBuscar={setBusqueda} nombres={nombres}
            contactos={general ? contactos : null} alElegir={abrirPunto} />
        </div>
      </div>

      {borrador && (
        <FormPunto key={borrador.punto?.id ?? `${borrador.fx},${borrador.fy}`} borrador={borrador}
          circuitosPermitidos={misCircuitos} verTelefonos={general}
          contacto={borrador.punto ? contactos.get(borrador.punto.id) : undefined}
          puedeBorrar={!!borrador.punto && puedeBorrar(borrador.punto)}
          nombreAutor={borrador.punto?.creado_por ? nombres.get(borrador.punto.creado_por) : undefined}
          alCerrar={() => { setBorrador(null); resumen.recargar() }} />
      )}
    </>
  )
}

function Chip({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={activo} onClick={onClick}
      className={'flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm ' +
        (activo ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white text-slate-700')}>
      {children}
    </button>
  )
}
