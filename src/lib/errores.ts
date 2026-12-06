// Traduce errores de Supabase/Postgres a mensajes para el equipo.
interface ErrorConCodigo { code?: string; message?: string; status?: number }

export function mensajeError(e: unknown): string {
  const err = (e ?? {}) as ErrorConCodigo
  switch (err.code) {
    case '42501': return 'No tenés permiso para hacer eso.'
    case '23505': return 'Ya existe un registro con esos datos.'
    case '23503': return 'Hace referencia a algo que no existe (por ejemplo, un circuito o barrio).'
    case '23514': return err.message?.includes('coordinador general')
      ? 'Tiene que quedar al menos un coordinador general activo.'
      : 'Algún dato no cumple las reglas. Revisá el formulario.'
    case 'over_email_send_rate_limit': return 'Se pidieron demasiados links. Esperá unos minutos y probá de nuevo.'
  }
  if (err.status === 429) return 'Demasiados intentos. Esperá unos minutos y probá de nuevo.'
  if ((globalThis as { navigator?: { onLine?: boolean } }).navigator?.onLine === false) return 'No hay conexión. Probá de nuevo cuando tengas señal.'
  return 'Algo salió mal. Probá de nuevo y, si sigue, avisale al coordinador general.'
}
