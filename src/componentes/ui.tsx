// Piezas de interfaz comunes. Pensadas para el celular: blancos táctiles de 44 px o más.
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react'

const unir = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ')

type Variante = 'primario' | 'secundario' | 'peligro'
const VARIANTES: Record<Variante, string> = {
  primario: 'bg-slate-900 text-white hover:bg-slate-700',
  secundario: 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-100',
  peligro: 'border border-red-300 bg-white text-red-700 hover:bg-red-50',
}

export function Boton({ variante = 'primario', className, ...p }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante }) {
  return (
    <button
      {...p}
      className={unir('min-h-11 rounded-lg px-4 font-semibold disabled:opacity-50', VARIANTES[variante], className)}
    />
  )
}

export function Campo({ etiqueta, ayuda, children }: { etiqueta: string; ayuda?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm font-semibold text-slate-700">
      {etiqueta}
      {children}
      {ayuda && <span className="text-xs font-normal text-slate-500">{ayuda}</span>}
    </label>
  )
}

const ENTRADA = 'min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-base font-normal text-slate-900'

export const Entrada = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) =>
  <input {...p} className={unir(ENTRADA, className)} />

export const Selector = ({ className, ...p }: SelectHTMLAttributes<HTMLSelectElement>) =>
  <select {...p} className={unir(ENTRADA, className)} />

export function Aviso({ tipo = 'info', children }: { tipo?: 'info' | 'error' | 'ok'; children: ReactNode }) {
  const estilo = { info: 'border-slate-200 bg-white', error: 'border-red-200 bg-red-50 text-red-800',
    ok: 'border-green-200 bg-green-50 text-green-800' }[tipo]
  return <p role={tipo === 'error' ? 'alert' : 'status'} className={unir('rounded-lg border p-3 text-sm', estilo)}>{children}</p>
}

export function Tarjeta({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={unir('rounded-xl border border-slate-200 bg-white p-4', className)}>{children}</section>
}

export function Titulo({ children, bajada }: { children: ReactNode; bajada?: string }) {
  return (
    <header className="mb-4">
      <h1 className="text-2xl font-extrabold tracking-tight">{children}</h1>
      {bajada && <p className="mt-1 text-slate-600">{bajada}</p>}
    </header>
  )
}

/** Casillas de los 14 circuitos. */
export function ElegirCircuitos({ valor, onChange, circuitos }:
  { valor: number[]; onChange: (c: number[]) => void; circuitos: number[] }) {
  return (
    <div className="grid grid-cols-7 gap-1" role="group" aria-label="Circuitos">
      {circuitos.map(c => {
        const marcado = valor.includes(c)
        return (
          <button
            key={c}
            type="button"
            aria-pressed={marcado}
            onClick={() => onChange(marcado ? valor.filter(x => x !== c) : [...valor, c])}
            className={unir('min-h-11 rounded-lg border text-sm font-semibold',
              marcado ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white')}
          >
            {c}
          </button>
        )
      })}
    </div>
  )
}
