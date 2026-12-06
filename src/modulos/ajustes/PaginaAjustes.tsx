import { useState, type FormEvent } from 'react'
import { Aviso, Boton, Campo, Entrada, Tarjeta, Titulo } from '../../componentes/ui'
import { DESCRIPCION_PESOS, PESOS_POR_DEFECTO, leerPesos, type Pesos } from '../../dominio/tablero'
import { guardarConfig, useConfig } from '../../lib/datos/config'
import { mensajeError } from '../../lib/errores'

/** Ajustes compartidos: solo coordinador general (la ruta no se muestra a otros y la base lo exige). */
export default function PaginaAjustes() {
  const config = useConfig()
  return (
    <>
      <Titulo bajada="Ajustes que valen para todo el equipo.">Ajustes</Titulo>
      {config.error && <Aviso tipo="error">{config.error}</Aviso>}
      {config.datos && <FormPesos inicial={config.datos.pesos} alGuardar={config.recargar} />}
    </>
  )
}

function FormPesos({ inicial, alGuardar }: { inicial: Pesos; alGuardar: () => void }) {
  const [valores, setValores] = useState<Record<keyof Pesos, string>>(
    () => Object.fromEntries(Object.entries(inicial).map(([k, v]) => [k, String(v).replace('.', ',')])) as Record<keyof Pesos, string>)
  const [msj, setMsj] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)

  async function guardar(e: FormEvent) {
    e.preventDefault()
    const pesos = leerPesos(Object.fromEntries(Object.entries(valores).map(([k, v]) => [k, v.replace(',', '.')])))
    try {
      await guardarConfig('pesos_prioridad', pesos)
      setMsj({ tipo: 'ok', texto: 'Guardado. El tablero ya usa los pesos nuevos.' })
      alGuardar()
    } catch (err) { setMsj({ tipo: 'error', texto: mensajeError(err) }) }
  }

  return (
    <Tarjeta>
      <h2 className="mb-1 text-lg font-extrabold">Pesos de la prioridad semanal</h2>
      <p className="mb-3 text-sm text-slate-600">
        Cada circuito suma estos valores; el tablero los ordena de mayor a menor. Un número más alto le da más
        importancia a ese factor.
      </p>
      <form onSubmit={guardar} className="flex flex-col gap-3">
        {(Object.keys(PESOS_POR_DEFECTO) as (keyof Pesos)[]).map(k => (
          <Campo key={k} etiqueta={DESCRIPCION_PESOS[k]} ayuda={`Por defecto: ${String(PESOS_POR_DEFECTO[k]).replace('.', ',')}`}>
            <Entrada inputMode="decimal" value={valores[k]} pattern="-?[0-9]+([.,][0-9]+)?" required
              onChange={e => setValores(v => ({ ...v, [k]: e.target.value }))} />
          </Campo>
        ))}
        {msj && <Aviso tipo={msj.tipo}>{msj.texto}</Aviso>}
        <div className="flex flex-wrap gap-2">
          <Boton type="submit">Guardar pesos</Boton>
          <Boton type="button" variante="secundario" onClick={() =>
            setValores(Object.fromEntries(Object.entries(PESOS_POR_DEFECTO).map(([k, v]) => [k, String(v).replace('.', ',')])) as Record<keyof Pesos, string>)}>
            Volver a los de por defecto
          </Boton>
        </div>
      </form>
    </Tarjeta>
  )
}
