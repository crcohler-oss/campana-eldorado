// Plano de Eldorado en fase 1: coordenadas en fracciones (0..1) del plano recortado, sin georreferenciar.
// En Leaflet (L.CRS.Simple) el plano ocupa [[-ALTO, 0], [0, ANCHO]].
import datos from '../../datos/circuitos_barrios.json'
import type { Catalogo, Fraccion } from './catalogo'

export const ANCHO = 3200
export const ALTO = 1555.5
export const LIMITES: [[number, number], [number, number]] = [[-ALTO, 0], [0, ANCHO]]

/** Las etiquetas con x mayor a esto están en los recuadros de detalle del plano, no en su lugar real. */
export const LIMITE_RECUADROS = 0.86
/** Relación alto/ancho del plano: para medir distancias parejas en x e y. */
const ASPECTO = ALTO / ANCHO
/** Distancia máxima (en fracción del ancho) para sugerir un barrio al tocar el plano. */
const RADIO_SUGERENCIA = 0.04

export const aLatLng = (fx: number, fy: number): [number, number] => [-fy * ALTO, fx * ANCHO]
export const aFraccion = (lat: number, lng: number) => ({ fx: lng / ANCHO, fy: -lat / ALTO })
export const enPlano = (fx: number, fy: number) => fx >= 0 && fx <= 1 && fy >= 0 && fy <= 1

export interface Barrio {
  numero: string
  nombre: string
  circuito: number
  etiquetas: Fraccion[]
}

export interface Circuito {
  numero: number
  color: string
  centro: Fraccion
  poligonos: Fraccion[][]
}

const catalogo = datos as unknown as Catalogo
export const CIRCUITOS_PLANO: Circuito[] = catalogo.circuitos.map(({ barrios: _b, ...c }) => c)
export const BARRIOS: Barrio[] = catalogo.circuitos.flatMap(c => c.barrios.map(b => ({ ...b, circuito: c.numero })))
export const BARRIO_POR_NUMERO = new Map(BARRIOS.map(b => [b.numero, b]))
export const COLOR_CIRCUITO = new Map(CIRCUITOS_PLANO.map(c => [c.numero, c.color]))

/** Texto de un barrio como lo usa el equipo: "42B Ntra. Sra. de Fátima". */
export const textoBarrio = (numero: string | null | undefined) => {
  if (!numero) return ''
  const b = BARRIO_POR_NUMERO.get(numero)
  return b ? `${b.numero} ${b.nombre}` : numero
}

/** Etiquetas ubicadas en el plano (sin las de los recuadros de detalle). */
export const etiquetasEnPlano = (b: Pick<Barrio, 'etiquetas'>) => b.etiquetas.filter(p => p[0] <= LIMITE_RECUADROS)

export interface Sugerencia {
  circuito: number
  barrio: string | null
}

/**
 * Barrio y circuito sugeridos para un punto tocado en el plano: el barrio cuya etiqueta está más cerca entre
 * los candidatos (por ejemplo, los del circuito seleccionado). Si la etiqueta más cercana está lejos, se sugiere
 * solo su circuito. Null si no hay candidatos con etiqueta.
 */
export function sugerirBarrio(fx: number, fy: number, candidatos: Barrio[]): Sugerencia | null {
  let mejor: Barrio | null = null
  let distancia = Infinity
  for (const b of candidatos) {
    for (const [x, y] of etiquetasEnPlano(b)) {
      const d = (x - fx) ** 2 + ((y - fy) * ASPECTO) ** 2
      if (d < distancia) { distancia = d; mejor = b }
    }
  }
  if (!mejor) return null
  return { circuito: mejor.circuito, barrio: distancia < RADIO_SUGERENCIA ** 2 ? mejor.numero : null }
}

/** Rectángulo (en fracciones, con margen) que contiene el contorno y las etiquetas de un circuito. */
export function limitesCircuito(circuito: number, circuitos = CIRCUITOS_PLANO, barrios = BARRIOS):
  [Fraccion, Fraccion] | null {
  const puntos: Fraccion[] = [
    ...(circuitos.find(c => c.numero === circuito)?.poligonos.flat() ?? []),
    ...barrios.filter(b => b.circuito === circuito).flatMap(etiquetasEnPlano),
  ]
  if (!puntos.length) return null
  const xs = puntos.map(p => p[0]), ys = puntos.map(p => p[1])
  const m = 0.012
  return [[Math.min(...xs) - m, Math.min(...ys) - m], [Math.max(...xs) + m, Math.max(...ys) + m]]
}
