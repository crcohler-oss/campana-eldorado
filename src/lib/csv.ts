import { aCsv } from '../dominio/puntos'
import { hoyLocal } from '../dominio/fechas'

/** Descarga un CSV (con BOM para Excel). */
export function descargarCsv(nombre: string, encabezados: string[], filas: (string | number | null | undefined)[][]) {
  const url = URL.createObjectURL(new Blob([aCsv(encabezados, filas)], { type: 'text/csv;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `${nombre}-${hoyLocal()}.csv` })
  a.click()
  URL.revokeObjectURL(url)
}
