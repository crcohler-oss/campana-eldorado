// Fechas como texto AAAA-MM-DD (igual que las columnas date de la base), en la hora local del dispositivo.

export const hoyLocal = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

const aFecha = (f: string) => new Date(f + 'T12:00:00')

/** Días desde `desde` hasta `hasta` (positivo si `desde` es anterior). */
export const diasEntre = (desde: string, hasta: string) =>
  Math.round((aFecha(hasta).getTime() - aFecha(desde).getTime()) / 864e5)

export function sumarDias(f: string, n: number) {
  const d = aFecha(f)
  d.setDate(d.getDate() + n)
  return hoyLocal(d)
}

/** Lunes de la semana de `f` (semana de lunes a domingo). */
export const lunesDe = (f: string) => sumarDias(f, -((aFecha(f).getDay() + 6) % 7))

export const enSemana = (f: string | null | undefined, hoy: string) => {
  if (!f) return false
  const l = lunesDe(hoy)
  return f >= l && f <= sumarDias(l, 6)
}

/** 2026-12-06 → 06/12/2026 */
export const fechaCorta = (f: string | null | undefined) => (f ? f.split('-').reverse().join('/') : '')
