import L from 'leaflet'
import { HeatLayer } from 'leaflet.heat'
import 'leaflet/dist/leaflet.css'
import { useEffect, useMemo, useState } from 'react'
import { CircleMarker, MapContainer, Marker, Pane, Polygon, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import {
  BARRIOS, CIRCUITOS_PLANO, LIMITES, aFraccion, aLatLng, enPlano, etiquetasEnPlano, limitesCircuito, textoBarrio,
} from '../../dominio/plano'
import { TIPO, pesoCalor, type Punto } from '../../dominio/puntos'

const escapar = (s: string) => s.replace(/[&<>"']/g, m => `&#${m.charCodeAt(0)};`)
const URL_TILES = `${import.meta.env.BASE_URL}tiles/{z}/{x}/{y}.jpg`
/** Margen alrededor del plano hasta donde se puede arrastrar. */
const LIMITES_ARRASTRE: L.LatLngBoundsExpression = [[LIMITES[0][0] - 300, -300], [300, LIMITES[1][1] + 300]]
/** Rectángulo grande para el velo que oscurece la ciudad fuera del circuito elegido. */
const AFUERA: [number, number][] = [[-5000, -3000], [-5000, 6200], [3000, 6200], [3000, -3000]]

export interface PropsPlano {
  puntos: Punto[]
  circuito: number            // 0 = todos
  barrio: string              // '' = ninguno
  mostrarMarcadores: boolean
  mostrarNumeros: boolean
  nombres: Map<string, string>
  puedeEditar: (p: Punto) => boolean
  alTocarPlano?: (fx: number, fy: number) => void
  alElegirBarrio: (numero: string) => void
  alEditar: (p: Punto) => void
}

export default function Plano(props: PropsPlano) {
  return (
    <MapContainer
      crs={L.CRS.Simple}
      bounds={LIMITES}
      maxBounds={LIMITES_ARRASTRE}
      minZoom={-2}
      maxZoom={4}
      zoomSnap={0.5}
      zoomDelta={0.5}
      attributionControl={false}
      className="h-[60vh] min-h-[360px] w-full bg-white md:h-[min(75vh,760px)]"
    >
      <TileLayer url={URL_TILES} tileSize={512} minZoom={-2} maxZoom={4} minNativeZoom={-2} maxNativeZoom={2}
        bounds={LIMITES} noWrap keepBuffer={3} />
      <Velo circuito={props.circuito} />
      <Encuadre circuito={props.circuito} barrio={props.barrio} />
      <Calor puntos={props.puntos} />
      {props.mostrarNumeros && <NumerosCircuito />}
      <EtiquetasBarrio circuito={props.circuito} barrio={props.barrio} alElegir={props.alElegirBarrio} />
      {/* Los puntos van por encima de las etiquetas de barrio (markerPane = 600) para que no queden tapados. */}
      <Pane name="puntos" style={{ zIndex: 650 }}>
        {props.mostrarMarcadores && props.puntos.map(p => <Marcador key={p.id} punto={p} {...props} />)}
      </Pane>
      {props.alTocarPlano && <Toques alTocar={props.alTocarPlano} />}
    </MapContainer>
  )
}

function Toques({ alTocar }: { alTocar: (fx: number, fy: number) => void }) {
  useMapEvents({
    click(e) {
      const { fx, fy } = aFraccion(e.latlng.lat, e.latlng.lng)
      if (enPlano(fx, fy)) alTocar(fx, fy)
    },
  })
  return null
}

/** Oscurece todo menos el circuito elegido y le marca el contorno. */
function Velo({ circuito }: { circuito: number }) {
  const anillos = useMemo(() => (CIRCUITOS_PLANO.find(c => c.numero === circuito)?.poligonos ?? [])
    .map(r => r.map(([x, y]) => aLatLng(x, y))), [circuito])
  if (!circuito || !anillos.length) return null
  return (
    <>
      <Polygon positions={[AFUERA, ...anillos]} interactive={false}
        pathOptions={{ stroke: false, fillColor: '#000', fillOpacity: 0.38 }} />
      <Polygon positions={anillos} interactive={false} pathOptions={{ color: '#111', weight: 3, fill: false }} />
    </>
  )
}

/** Vuela al circuito o barrio elegido (o a todo el plano). */
function Encuadre({ circuito, barrio }: { circuito: number; barrio: string }) {
  const map = useMap()
  useEffect(() => {
    const lim = circuito ? limitesCircuito(circuito) : null
    if (lim) {
      const [[x0, y0], [x1, y1]] = lim
      map.flyToBounds([aLatLng(x0, y1), aLatLng(x1, y0)], { duration: 0.6, maxZoom: 2 })
    } else if (!circuito) {
      map.flyToBounds(LIMITES, { duration: 0.6 })
    }
  }, [map, circuito])
  useEffect(() => {
    const e = barrio && BARRIOS.find(b => b.numero === barrio)
    const p = e ? etiquetasEnPlano(e)[0] : undefined
    if (p) map.flyTo(aLatLng(p[0], p[1]), Math.max(map.getZoom(), 1.5), { duration: 0.5 })
  }, [map, barrio])
  return null
}

function Calor({ puntos }: { puntos: Punto[] }) {
  const map = useMap()
  useEffect(() => {
    if (!puntos.length) return
    const capa = new HeatLayer(
      puntos.map(p => [...aLatLng(p.fx, p.fy), pesoCalor(p)] as [number, number, number]),
      { radius: 38, blur: 30, maxZoom: 1, minOpacity: 0.25 },
    ) as unknown as L.Layer
    map.addLayer(capa)
    return () => { map.removeLayer(capa) }
  }, [map, puntos])
  return null
}

function NumerosCircuito() {
  return (
    <>
      {CIRCUITOS_PLANO.map(c => (
        <Marker key={c.numero} position={aLatLng(...c.centro)} interactive={false} keyboard={false}
          icon={L.divIcon({ className: 'etq-circuito', html: String(c.numero), iconSize: [30, 24], iconAnchor: [15, 12] })} />
      ))}
    </>
  )
}

/** Nombres de barrio: los del circuito elegido, o todos al acercarse (zoom 1 o más). */
function EtiquetasBarrio({ circuito, barrio, alElegir }:
  { circuito: number; barrio: string; alElegir: (numero: string) => void }) {
  const map = useMap()
  const [zoom, setZoom] = useState(() => map.getZoom())
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) })
  const visibles = BARRIOS.filter(b => (circuito ? b.circuito === circuito : zoom >= 1))
  return (
    <>
      {visibles.flatMap(b => etiquetasEnPlano(b).map((p, i) => (
        <Marker key={`${b.numero}-${i}`} position={aLatLng(p[0], p[1])} keyboard={false}
          eventHandlers={{ click: e => { L.DomEvent.stop(e); alElegir(b.numero) } }}
          icon={L.divIcon({
            className: '', iconSize: undefined, iconAnchor: [0, 0],
            html: `<span class="etq-barrio${barrio === b.numero ? ' sel' : ''}">${escapar(textoBarrio(b.numero))}</span>`,
          })} />
      )))}
    </>
  )
}

function Marcador({ punto: p, nombres, puedeEditar, alEditar }:
  { punto: Punto } & Pick<PropsPlano, 'nombres' | 'puedeEditar' | 'alEditar'>) {
  const t = TIPO[p.tipo]
  const map = useMap()
  return (
    <CircleMarker center={aLatLng(p.fx, p.fy)} radius={5 + p.intensidad}
      pathOptions={{ color: '#fff', weight: 2, fillColor: t.color, fillOpacity: 0.95 }}>
      <Popup>
        <div className="flex flex-col gap-1 text-sm">
          <b>{p.nombre || t.nombre}</b>
          <span className="text-xs">{t.nombre} · {textoBarrio(p.barrio) || 'sin barrio'} · Circuito {p.circuito}</span>
          {p.votantes != null && <span className="text-xs">Votantes aprox.: {p.votantes}</span>}
          {p.notas && <span className="text-xs">{p.notas}</span>}
          <span className="text-xs text-slate-500">
            Cargó {(p.creado_por && nombres.get(p.creado_por)) || 'alguien del equipo'} ·{' '}
            {new Date(p.creado_en).toLocaleDateString('es-AR')}
          </span>
          {puedeEditar(p) && (
            <button type="button" className="mt-1 min-h-9 rounded-md border border-slate-300 px-3 font-semibold"
              onClick={() => { map.closePopup(); alEditar(p) }}>
              Editar
            </button>
          )}
        </div>
      </Popup>
    </CircleMarker>
  )
}
