// Tipos y validación del catálogo geográfico (datos/circuitos_barrios.json).

/** Punto en fracciones del plano: [fx, fy], x hacia la derecha, y hacia abajo. */
export type Fraccion = [number, number]

export interface BarrioCatalogo {
  numero: string
  nombre: string
  etiquetas: Fraccion[]
}

export interface CircuitoCatalogo {
  numero: number
  color: string
  centro: Fraccion
  poligonos: Fraccion[][]
  barrios: BarrioCatalogo[]
}

export interface Catalogo {
  circuitos: CircuitoCatalogo[]
}

const enRango = (p: unknown): boolean =>
  Array.isArray(p) && p.length === 2 && p.every(v => typeof v === 'number' && v >= 0 && v <= 1)

/** Devuelve la lista de problemas encontrados (vacía si el catálogo es válido). */
export function validarCatalogo(datos: Catalogo): string[] {
  const errores: string[] = []
  const vistos = new Set<string>()
  const circuitos = new Set<number>()

  for (const c of datos.circuitos ?? []) {
    if (!Number.isInteger(c.numero)) errores.push(`Circuito con número inválido: ${c.numero}`)
    if (circuitos.has(c.numero)) errores.push(`Circuito repetido: ${c.numero}`)
    circuitos.add(c.numero)
    if (!/^#[0-9a-fA-F]{6}$/.test(c.color)) errores.push(`Circuito ${c.numero}: color inválido ${c.color}`)
    if (!enRango(c.centro)) errores.push(`Circuito ${c.numero}: centro fuera del plano`)
    for (const anillo of c.poligonos ?? []) {
      if (anillo.length < 3) errores.push(`Circuito ${c.numero}: polígono con menos de 3 vértices`)
      if (!anillo.every(enRango)) errores.push(`Circuito ${c.numero}: vértice fuera del plano`)
    }
    for (const b of c.barrios ?? []) {
      if (!/^[0-9]+[A-Z]?$/.test(b.numero)) errores.push(`Barrio con número inválido: ${b.numero}`)
      if (vistos.has(b.numero)) errores.push(`Barrio repetido: ${b.numero}`)
      vistos.add(b.numero)
      if (!b.nombre?.trim()) errores.push(`Barrio ${b.numero}: sin nombre`)
      if (!(b.etiquetas ?? []).every(enRango)) errores.push(`Barrio ${b.numero}: etiqueta fuera del plano`)
    }
  }
  return errores
}
